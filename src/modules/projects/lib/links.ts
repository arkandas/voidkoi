/** A project's links. Kept free of React so it can be tested directly. */

/**
 * The address as it is kept: a page of this suite as its path, so the link
 * still works when the suite moves to another address, and anything else as
 * the web address it is. Null when it is neither.
 */
export function linkAddress(value: string, origin: string): string | null {
  const text = value.trim();
  if (/^\/(?!\/)\S*$/.test(text)) return text;
  if (!/^https?:\/\/\S+$/i.test(text)) return null;
  try {
    const url = new URL(text);
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : text;
  } catch {
    return null;
  }
}

/** Where a link leads, as it reads under its name: a site's host and path, or a page's path inside the suite. */
export function shortAddress(url: string): string {
  if (url.startsWith('/')) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return url;
  }
}
