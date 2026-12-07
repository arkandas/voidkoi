import { inlineType, showsAtOwnAddress } from '@/lib/file-types';
import { isDrawing } from '@/modules/projects/lib/file-groups';

/** How a project's files are sent to the browser. Kept free of the disk and the database so it can be tested directly. */

export interface Served {
  /** The Content-Type it goes with. */
  type: string;
  /** Whether the browser may show it at its own address. Otherwise it is downloaded there. */
  inline: boolean;
}

/**
 * The type a file is sent with, and whether its own address shows it. A file
 * that could run as this site is only ever downloaded there, whatever policy
 * the response carries: an SVG still shows where a page puts it in a picture,
 * which runs nothing. Text of any kind is plain text.
 */
export function servedAs(mime: string | null, name: string, download: boolean): Served {
  const type = download ? null : inlineType(mime, name);
  if (type === null) return { type: 'application/octet-stream', inline: false };
  return { type, inline: showsAtOwnAddress(type) };
}

/** The names sharp gives the bytes of the pictures the server reads. It calls an AVIF file "heif". */
const READABLE = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);

/** Whether the server reads a file as a picture, by what sharp finds in its bytes. Never an SVG, whatever the file is called. */
export function readsAsPicture(format: string | undefined): boolean {
  return READABLE.has(format ?? '');
}

/** Where a file's small picture comes from: the copy kept beside it, or the file itself. */
export type Miniature = 'stored' | 'itself';

/**
 * The small picture a file has of itself, or null when it has none. A photo
 * has the WebP made as it arrived. An SVG is its own small picture: it scales
 * to any box, and the server never reads one to draw it. It is sent like the
 * file, so it shows inside a page's picture and is only ever downloaded at its
 * own address.
 */
export function miniatureOf(mime: string | null, stored: boolean): Miniature | null {
  if (stored) return 'stored';
  return isDrawing({ mime }) ? 'itself' : null;
}
