/** What files are called. Kept free of the database and the disk so it can be tested directly. */

/** A file's name as it is kept: one line, no path, never empty. Null when nothing usable is left. */
export function cleanFileName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split(/[\\/]/)
    .pop()!
    .trim()
    .slice(0, 255);
  return name === '' || name === '.' || name === '..' ? null : name;
}

/** Names for a zip's top level, each once: a second "board.jpg" becomes "board (2).jpg". */
export function freeNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map(name => {
    const dot = name.lastIndexOf('.');
    let free = name;
    for (let count = 2; taken.has(free.toLowerCase()); count++) {
      free = dot > 0 ? `${name.slice(0, dot)} (${count})${name.slice(dot)}` : `${name} (${count})`;
    }
    taken.add(free.toLowerCase());
    return free;
  });
}
