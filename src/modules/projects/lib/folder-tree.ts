import { cleanFileName } from '@/modules/projects/lib/names';

/** A project's folders as a tree, worked out from each one's parent. Kept free of the database so it can be tested directly. */

/** How deep folders may nest. */
export const MAX_FOLDER_DEPTH = 32;

interface Node {
  id: number;
  parentId: number | null;
}

/** A folder and every folder inside it, however deep. */
export function withDescendants(folders: readonly Node[], id: number): Set<number> {
  const found = new Set([id]);
  // Each pass takes the folders one level further down.
  for (let grew = true; grew; ) {
    grew = false;
    for (const folder of folders) {
      if (folder.parentId === null || found.has(folder.id) || !found.has(folder.parentId)) continue;
      found.add(folder.id);
      grew = true;
    }
  }
  return found;
}

/** The folders from the top down to one, itself last. Empty for the top, and for a folder that isn't there. */
export function pathTo<T extends Node>(folders: readonly T[], id: number | null): T[] {
  const byId = new Map(folders.map(folder => [folder.id, folder]));
  const path: T[] = [];
  let at = id === null ? undefined : byId.get(id);
  // Never more steps than there are folders, whatever the parents say.
  while (at && path.length < folders.length) {
    path.unshift(at);
    at = at.parentId === null ? undefined : byId.get(at.parentId);
  }
  return path;
}

/** Every folder with how deep it sits, each followed by what is inside it: the order a tree is drawn in. */
export function inTreeOrder<T extends Node>(folders: readonly T[]): Array<{ folder: T; depth: number }> {
  const rows: Array<{ folder: T; depth: number }> = [];
  const walk = (parentId: number | null, depth: number): void => {
    // Never deeper than there are folders, whatever the parents say.
    if (depth > folders.length) return;
    for (const folder of folders) {
      if (folder.parentId !== parentId) continue;
      rows.push({ folder, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

/** How many levels of folders one has inside it: none is 0. */
export function levelsUnder(folders: readonly Node[], id: number): number {
  const own = pathTo(folders, id).length;
  let deepest = 0;
  for (const inside of withDescendants(folders, id)) deepest = Math.max(deepest, pathTo(folders, inside).length - own);
  return deepest;
}

/**
 * The names in a path like "Production/Gerbers", each as a name is kept. Empty
 * for no path. Null when a part can't be a name, or the path goes deeper than
 * folders may nest.
 */
export function splitFolderPath(path: unknown): string[] | null {
  if (path === undefined || path === null || path === '') return [];
  if (typeof path !== 'string' || path.length > 8192) return null;
  const parts = path.split('/').filter(part => part.trim() !== '');
  if (parts.length > MAX_FOLDER_DEPTH) return null;
  const names = parts.map(cleanFileName);
  return names.every((name): name is string => name !== null) ? names : null;
}

/** Whether two names are the same folder's: case and the way an accent is stored don't tell them apart. */
export function sameName(one: string, other: string): boolean {
  return one.normalize('NFC').toLowerCase() === other.normalize('NFC').toLowerCase();
}
