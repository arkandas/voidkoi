import { createReadStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';

import sharp from 'sharp';

import type { ProjectFile } from '@/generated/prisma/client';
import { ApiError } from '@/lib/error-codes';
import { thumbnailSource, typeFor } from '@/lib/file-types';
import { contentDisposition, parseRange } from '@/lib/http';
import { isKey, newKey } from '@/lib/ids';
import { prisma } from '@/lib/prisma';
import { BodyTooLarge, saveBody } from '@/lib/request';
import { dataPath } from '@/lib/storage';
import { maxUploadBytes } from '@/modules/projects/lib/limits';
import { cleanFileName } from '@/modules/projects/lib/names';
import { servedAs } from '@/modules/projects/lib/serving';

/**
 * A project's files on disk, named by their storage key:
 *
 *   projects/files/ab/abXXXX…    what was uploaded, as it arrived
 *   projects/thumbs/ab/abXXXX…   a small WebP of a picture, same key
 */
type Area = 'files' | 'thumbs';

/** All the files of an account's projects together. */
export const MAX_ACCOUNT_BYTES = 20 * 1024 * 1024 * 1024;

/** Thumbnails fit in this square: enough for a card's picture on a sharp screen. */
const THUMB_EDGE = 720;

/** Pictures with more pixels are not read. */
const MAX_PIXELS = 200_000_000;

/** What sharp may read in someone's picture, by its bytes. Never SVG, whatever the file is called. */
const RASTER_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'tiff']);

/** Nothing served here may run as this site. PDFs go without it: the browser's viewer refuses a sandbox. */
const SANDBOX = "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox";

function pathOf(area: Area, key: string): string {
  if (!isKey(key)) throw new Error(`Not a storage key: ${key}`);
  return join(dataPath('projects', area), key.slice(0, 2), key);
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

/** A picture's size, upright, and its thumbnail on disk. Null for anything sharp doesn't read as a picture. */
async function describePicture(key: string): Promise<{ width: number | null; height: number | null } | null> {
  try {
    const image = sharp(pathOf('files', key), { failOn: 'none', animated: false, limitInputPixels: MAX_PIXELS });
    const meta = await image.metadata();
    if (!RASTER_FORMATS.has(meta.format ?? '')) return null;
    const target = pathOf('thumbs', key);
    await mkdir(dirname(target), { recursive: true });
    await image.rotate().resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: 'inside', withoutEnlargement: true }).webp({ quality: 76 }).toFile(target);
    // Orientations 5 to 8 are a quarter turn: width and height swap.
    const turned = (meta.orientation ?? 1) >= 5;
    return { width: (turned ? meta.height : meta.width) ?? null, height: (turned ? meta.width : meta.height) ?? null };
  } catch {
    await rm(pathOf('thumbs', key), { force: true }).catch(() => {});
    return null;
  }
}

/**
 * Keeps the file a request carries as its body, for a project, in one of its
 * folders or at the top of its files. Its name comes in `X-File-Name`,
 * URL-encoded, and its type in `X-File-Type`. The bytes go to disk as they
 * arrive, and a picture gets its thumbnail before the answer. A file over the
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
    const picture = thumbnailSource(mime, named) === 'image' ? await describePicture(key) : null;
    return await prisma.projectFile.create({
      data: {
        project_id: projectId,
        folder_id: folderId,
        name: named,
        size,
        mime,
        storage_key: key,
        has_thumbnail: picture !== null,
        width: picture?.width ?? null,
        height: picture?.height ?? null,
      },
    });
  } catch (error) {
    await removeStored([key]);
    throw error;
  }
}

/** Files and their thumbnails, gone from disk. One already gone is fine: the end state is the same. */
export async function removeStored(keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    await Promise.all([rm(pathOf('files', key), { force: true }), rm(pathOf('thumbs', key), { force: true })]).catch(() => {});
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

/** The small WebP of a picture. */
export async function serveThumbnail(request: Request, file: ProjectFile): Promise<Response> {
  const size = file.has_thumbnail ? await sizeOf('thumbs', file.storage_key) : null;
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

/** A stored file read from its start, for a zip. */
export function readFile(key: string): ReadableStream<Uint8Array> {
  return stream('files', key);
}
