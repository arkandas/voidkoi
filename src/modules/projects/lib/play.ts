import type { ProjectFile } from '@/generated/prisma/client';
import { playsDirectly, previewKind } from '@/lib/file-types';
import { probe, startStream, streamType } from '@/lib/playback';
import { SANDBOX, storedPath } from '@/modules/projects/lib/files';

/** A project's video or sound for the player: what it holds, and its stream when the browser cannot play the file as it is. */

function playable(file: ProjectFile): boolean {
  const kind = previewKind(file.mime, file.name);
  return kind === 'video' || kind === 'audio';
}

/** What the player shows before it plays: length, picture size, whether the browser plays it as it is, and the type of the server's stream. */
export async function mediaResponse(file: ProjectFile): Promise<Response> {
  if (!playable(file)) return new Response(null, { status: 404 });
  const info = await probe(storedPath(file.storage_key), file.storage_key);
  if (!info || (!info.video && !info.audio)) return Response.json({ playable: false }, { headers: { 'Cache-Control': 'no-store' } });
  return Response.json(
    {
      playable: true,
      direct: playsDirectly(file.mime),
      duration: info.duration,
      video: info.video ? { width: info.video.width, height: info.video.height } : null,
      stream: streamType(info),
      title: info.title,
      artist: info.artist,
      album: info.album,
    },
    { headers: { 'Cache-Control': 'private, max-age=300' } },
  );
}

/** The video or sound converted for the browser as it plays, from `?t=` seconds. 503 while the server has enough conversions running. */
export async function streamResponse(request: Request, file: ProjectFile): Promise<Response> {
  if (!playable(file)) return new Response(null, { status: 404 });
  const path = storedPath(file.storage_key);
  const info = await probe(path, file.storage_key);
  if (!info || (!info.video && !info.audio)) return new Response(null, { status: 415 });

  const requested = Number(new URL(request.url).searchParams.get('t') ?? 0);
  const limit = info.duration ?? Number.POSITIVE_INFINITY;
  const start = Number.isFinite(requested) && requested > 0 ? Math.min(requested, limit) : 0;

  const stream = startStream(path, info, start, request.signal);
  if (stream === 'busy') return new Response(null, { status: 503, headers: { 'Retry-After': '5' } });
  return new Response(stream.body, {
    headers: {
      'Content-Type': stream.type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': SANDBOX,
    },
  });
}
