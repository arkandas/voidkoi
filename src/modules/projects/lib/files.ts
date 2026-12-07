import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';

import sharp, { type Sharp } from 'sharp';

import type { ProjectFile } from '@/generated/prisma/client';
import { ApiError } from '@/lib/error-codes';
import { needsPreview, thumbnailSource, typeFor } from '@/lib/file-types';
import { heicPixels } from '@/lib/heic';
import { contentDisposition, parseRange } from '@/lib/http';
import { isKey, newKey } from '@/lib/ids';
import { videoFrame } from '@/lib/media-tools';
import { prisma } from '@/lib/prisma';
import { BodyTooLarge, saveBody } from '@/lib/request';
import { dataPath } from '@/lib/storage';
import { maxUploadBytes } from '@/modules/projects/lib/limits';
import { cleanFileName } from '@/modules/projects/lib/names';
import { miniatureOf, readsAsPicture, servedAs } from '@/modules/projects/lib/serving';

/**
 * A project's files on disk, named by their storage key:
 *
 *   projects/files/ab/abXXXX…    what was uploaded, as it arrived
 *   projects/thumbs/ab/abXXXX…   a small WebP of a photo or of a frame of a video, same key
 *   projects/previews/ab/abXXXX… a large WebP of a photo no browser shows as it is (HEIC, TIFF), same key
 *
 * An SVG has no copy there: it is its own small picture.
 */
type Area = 'files' | 'thumbs' | 'previews';

/** All the files of an account's projects together. */
export const MAX_ACCOUNT_BYTES = 20 * 1024 * 1024 * 1024;

/** Thumbnails fit in this square: enough for a card's picture on a sharp screen. */
const THUMB_EDGE = 720;

/** Large copies fit in this one: sharp on a big screen, a fraction of a camera original. */
const PREVIEW_EDGE = 2560;

/** Pictures with more pixels are not read. */
const MAX_PIXELS = 200_000_000;

/** Nothing served here may run as this site. PDFs go without it: the browser's viewer refuses a sandbox. */
export const SANDBOX = "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox";

function pathOf(area: Area, key: string): string {
  if (!isKey(key)) throw new Error(`Not a storage key: ${key}`);
  return join(dataPath('projects', area), key.slice(0, 2), key);
}

/** Where a stored file is on disk, for the tools that read it. */
export function storedPath(key: string): string {
  return pathOf('files', key);
}

async function sizeOf(area: Area, key: string): Promise<number | null> {
  try {
    return (await stat(pathOf(area, key))).size;
  } catch {
    return null;
  }
}

/** Everything the account keeps in its projects, those in the trash included: the space comes back when they are deleted for good. */
export async function usageOf(userId: number): Promise<number> {
  const { _sum } = await prisma.projectFile.aggregate({ where: { project: { user_id: userId } }, _sum: { size: true } });
  return Number(_sum.size ?? 0);
}

/**
 * The picture in a stored file as the image library holds it, upright, with
 * its size. A HEIC photo comes through its own decoder. Null for anything the
 * server doesn't read as a picture.
 */
async function pictureIn(key: string, mime: string | null): Promise<{ image: Sharp; width: number | null; height: number | null } | null> {
  if (thumbnailSource(mime) === 'heic') {
    const { data, width, height } = await heicPixels(pathOf('files', key));
    return { image: sharp(data, { raw: { width, height, channels: 4 }, limitInputPixels: MAX_PIXELS }), width, height };
  }
  const image = sharp(pathOf('files', key), { failOn: 'none', animated: false, limitInputPixels: MAX_PIXELS });
  const meta = await image.metadata();
  if (!readsAsPicture(meta.format)) return null;
  // Orientations 5 to 8 are a quarter turn: width and height swap.
  const turned = (meta.orientation ?? 1) >= 5;
  return { image: image.rotate(), width: (turned ? meta.height : meta.width) ?? null, height: (turned ? meta.width : meta.height) ?? null };
}

/** A WebP of a picture that fits a square of `edge`, kept for `key` in `area`. It appears whole or not at all. */
async function writeCopy(image: Sharp, area: Area, key: string, edge: number, quality: number): Promise<void> {
  const target = pathOf(area, key);
  const draft = `${target}.${newKey()}`;
  await mkdir(dirname(target), { recursive: true });
  try {
    await image.clone().resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true }).webp({ quality }).toFile(draft);
    await rename(draft, target);
  } catch (error) {
    await rm(draft, { force: true }).catch(() => {});
    throw error;
  }
}

/**
 * A picture's size, upright, and its copies on disk: the thumbnail, and for a
 * photo no browser shows as it is a large one for the viewer. Null for
 * anything the server doesn't read as a picture.
 */
async function describePicture(key: string, mime: string | null): Promise<{ width: number | null; height: number | null } | null> {
  try {
    const found = await pictureIn(key, mime);
    if (!found) return null;
    await writeCopy(found.image, 'thumbs', key, THUMB_EDGE, 76);
    if (needsPreview(mime)) await writeCopy(found.image, 'previews', key, PREVIEW_EDGE, 82);
    return { width: found.width, height: found.height };
  } catch {
    await Promise.all([rm(pathOf('thumbs', key), { force: true }), rm(pathOf('previews', key), { force: true })]).catch(() => {});
    return null;
  }
}

/**
 * The size of the large WebP of a photo no browser shows as it is, or null
 * when the file has none. A photo that arrived before these copies were kept
 * gets its copy now.
 */
export async function previewSize(file: Pick<ProjectFile, 'storage_key' | 'mime' | 'has_thumbnail'>): Promise<number | null> {
  if (!needsPreview(file.mime) || !file.has_thumbnail) return null;
  const size = await sizeOf('previews', file.storage_key);
  if (size !== null) return size;
  try {
    const found = await pictureIn(file.storage_key, file.mime);
    if (!found) return null;
    await writeCopy(found.image, 'previews', file.storage_key, PREVIEW_EDGE, 82);
  } catch {
    return null;
  }
  return sizeOf('previews', file.storage_key);
}

/** A frame of a video as its small picture on disk. False without ffmpeg, or for a video it cannot read. */
async function describeVideo(key: string): Promise<boolean> {
  try {
    const frame = await videoFrame(pathOf('files', key));
    if (!frame) return false;
    const target = pathOf('thumbs', key);
    await mkdir(dirname(target), { recursive: true });
    await sharp(frame, { limitInputPixels: MAX_PIXELS }).resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: 'inside', withoutEnlargement: true }).webp({ quality: 76 }).toFile(target);
    return true;
  } catch {
    await rm(pathOf('thumbs', key), { force: true }).catch(() => {});
    return false;
  }
}

/**
 * Keeps the file a request carries as its body, for a project, in one of its
 * folders or at the top of its files. Its name comes in `X-File-Name`,
 * URL-encoded, and its type in `X-File-Type`. The bytes go to disk as they
 * arrive, and a picture or a video gets its thumbnail before the answer. A file over the
 * limit an administrator set is refused, and so is one the account has no room for.
 */
export async function receiveFile(request: Request, userId: number, projectId: number, folderId: number | null = null): Promise<ProjectFile> {
  let named: string | null = null;
  try {
    named = cleanFileName(decodeURIComponent(request.headers.get('x-file-name') ?? ''));
  } catch {
    named = null;
  }
  if (!named) throw new ApiError('invalidName', 400);

  const declared = Number(request.headers.get('content-length') ?? Number.NaN);
  const most = (await maxUploadBytes()) ?? Number.MAX_SAFE_INTEGER;
  if (Number.isFinite(declared) && declared > most) throw new ApiError('fileTooLarge', 413);
  const room = MAX_ACCOUNT_BYTES - (await usageOf(userId));
  if (room <= 0 || (Number.isFinite(declared) && declared > room)) throw new ApiError('quotaExceeded', 413);

  const key = newKey();
  const path = pathOf('files', key);
  await mkdir(dirname(path), { recursive: true });
  let size: number;
  try {
    size = await saveBody(request, path, Math.min(most, room));
  } catch (error) {
    if (error instanceof BodyTooLarge) throw new ApiError(room < most ? 'quotaExceeded' : 'fileTooLarge', 413);
    throw error;
  }

  try {
    const mime = typeFor(named, request.headers.get('x-file-type'));
    const source = thumbnailSource(mime, named);
    const picture = source === 'image' || source === 'heic' ? await describePicture(key, mime) : null;
    const frame = source === 'video' ? await describeVideo(key) : false;
    return await prisma.projectFile.create({
      data: {
        project_id: projectId,
        folder_id: folderId,
        name: named,
        size,
        mime,
        storage_key: key,
        has_thumbnail: picture !== null || frame,
        width: picture?.width ?? null,
        height: picture?.height ?? null,
      },
    });
  } catch (error) {
    await removeStored([key]);
    throw error;
  }
}

/** The photos the server learned to read after files of their kind had arrived. */
const LATE_PICTURES = ['image/avif', 'image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'];

/**
 * Small pictures for the files that never got one: AVIF and HEIC photos and
 * videos that arrived while the server made none for them. Answers with how many it
 * made. One it still cannot read stays as it is.
 */
export async function catchUpPictures(): Promise<number> {
  const files = await prisma.projectFile.findMany({
    where: { has_thumbnail: false, OR: [{ mime: { in: LATE_PICTURES } }, { mime: { startsWith: 'video/' } }] },
    select: { id: true, storage_key: true, mime: true },
  });
  let made = 0;
  for (const file of files) {
    if (file.mime?.startsWith('video/')) {
      if (!(await describeVideo(file.storage_key))) continue;
      await prisma.projectFile.update({ where: { id: file.id }, data: { has_thumbnail: true } });
    } else {
      const picture = await describePicture(file.storage_key, file.mime);
      if (!picture) continue;
      await prisma.projectFile.update({ where: { id: file.id }, data: { has_thumbnail: true, width: picture.width, height: picture.height } });
    }
    made += 1;
  }
  return made;
}

/** Files and their copies, gone from disk. One already gone is fine: the end state is the same. */
export async function removeStored(keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    await Promise.all((['files', 'thumbs', 'previews'] as const).map(area => rm(pathOf(area, key), { force: true }))).catch(() => {});
  }
}

function stream(area: Area, key: string, range?: { start: number; end: number }): ReadableStream<Uint8Array> {
  return Readable.toWeb(createReadStream(pathOf(area, key), range)) as ReadableStream<Uint8Array>;
}

/**
 * Serve a project's file, whole or a byte range of it. Shown in the page only
 * when it is a type a browser shows safely; anything else is a download of
 * opaque bytes. A file never changes under its address, so it can be cached.
 */
export async function serveFile(request: Request, file: ProjectFile, download: boolean): Promise<Response> {
  const size = await sizeOf('files', file.storage_key);
  if (size === null) {
    console.error(`Project file ${file.id} has a row but no file on disk`);
    return new Response(null, { status: 404 });
  }
  const etag = `"${file.storage_key}"`;
  const { type, inline } = servedAs(file.mime, file.name, download);
  const headers = new Headers({
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Content-Disposition': contentDisposition(inline ? 'inline' : 'attachment', file.name),
    'Cache-Control': 'private, max-age=3600',
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  if (type !== 'application/pdf') headers.set('Content-Security-Policy', SANDBOX);
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });

  const range = parseRange(request.headers.get('range'), size);
  if (range === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) {
    headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    headers.set('Content-Length', String(range.end - range.start + 1));
    return new Response(stream('files', file.storage_key, range), { status: 206, headers });
  }
  headers.set('Content-Length', String(size));
  return new Response(stream('files', file.storage_key), { status: 200, headers });
}

/** A file's small picture: the WebP of a photo or of a video's frame, or an SVG itself, sent exactly as its file is. */
export async function serveThumbnail(request: Request, file: ProjectFile): Promise<Response> {
  const from = miniatureOf(file.mime, file.has_thumbnail);
  if (from === 'itself') return serveFile(request, file, false);
  const size = from === 'stored' ? await sizeOf('thumbs', file.storage_key) : null;
  if (size === null) return new Response(null, { status: 404 });
  const etag = `"t-${file.storage_key}"`;
  const headers = new Headers({
    'Content-Type': 'image/webp',
    'Content-Length': String(size),
    'Cache-Control': 'private, max-age=86400',
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': SANDBOX,
  });
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(stream('thumbs', file.storage_key), { headers });
}

/** The large WebP of a photo no browser shows as it is. */
export async function servePreview(request: Request, file: ProjectFile): Promise<Response> {
  const size = await previewSize(file);
  if (size === null) return new Response(null, { status: 404 });
  const etag = `"p-${file.storage_key}"`;
  const headers = new Headers({
    'Content-Type': 'image/webp',
    'Content-Length': String(size),
    'Cache-Control': 'private, max-age=86400',
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': SANDBOX,
  });
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(stream('previews', file.storage_key), { headers });
}

/** A stored file read from its start, for a zip: as it arrived, or its large WebP. */
export function readFile(key: string, copy: 'files' | 'previews' = 'files'): ReadableStream<Uint8Array> {
  return stream(copy, key);
}
