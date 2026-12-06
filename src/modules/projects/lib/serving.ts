import { inlineType, showsAtOwnAddress } from '@/lib/file-types';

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
