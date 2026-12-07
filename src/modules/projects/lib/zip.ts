import { makeZip, predictLength } from 'client-zip';

import { contentDisposition } from '@/lib/http';
import { readFile } from '@/modules/projects/lib/files';

/** Something that goes into a download: a stored file by its key, as it arrived or as its large WebP copy, or text made on the spot. */
export type ZipEntry = { path: string; modified: Date } & ({ key: string; size: number; copy?: 'previews' } | { text: string });

/**
 * Stream a zip of `entries` without compressing them: pictures and archives
 * already are. Its length is known up front, so the browser shows
 * real progress, and files are opened one at a time as the zip reaches them.
 */
export function zipResponse(entries: ZipEntry[], filename: string): Response {
  const encoder = new TextEncoder();
  const texts = new Map(entries.flatMap(entry => ('text' in entry ? [[entry.path, encoder.encode(entry.text)] as const] : [])));
  const length = predictLength(
    entries.map(entry => ({ name: entry.path, size: 'key' in entry ? entry.size : texts.get(entry.path)!.byteLength, lastModified: entry.modified })),
  );

  async function* inputs() {
    for (const entry of entries) {
      if ('key' in entry) yield { name: entry.path, lastModified: entry.modified, size: entry.size, input: readFile(entry.key, entry.copy) };
      else yield { name: entry.path, lastModified: entry.modified, input: texts.get(entry.path)! };
    }
  }

  return new Response(makeZip(inputs(), { length }), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Length': length.toString(),
      'Content-Disposition': contentDisposition('attachment', filename),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
