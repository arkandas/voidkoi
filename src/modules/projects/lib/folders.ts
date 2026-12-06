import { ApiError } from '@/lib/error-codes';
import { prisma } from '@/lib/prisma';
import { parseFolderId } from '@/lib/validate';
import { removeStored } from '@/modules/projects/lib/files';
import { MAX_FOLDER_DEPTH, levelsUnder, pathTo, sameName, withDescendants } from '@/modules/projects/lib/folder-tree';

/** The folders a project keeps its files in. Every one belongs to the project it is asked about, or the answer is 404. */

async function treeOf(projectId: number): Promise<Array<{ id: number; parentId: number | null; name: string }>> {
  const folders = await prisma.projectFolder.findMany({ where: { project_id: projectId }, select: { id: true, parent_id: true, name: true } });
  return folders.map(folder => ({ id: folder.id, parentId: folder.parent_id, name: folder.name }));
}

/** The folder of a project that a request names: null for the top of its files. */
export async function folderIn(projectId: number, value: unknown): Promise<number | null> {
  const id = parseFolderId(value);
  if (id === null) return null;
  const folder = id === undefined ? null : await prisma.projectFolder.findFirst({ where: { id, project_id: projectId }, select: { id: true } });
  if (!folder) throw new ApiError('folderNotFound', 404);
  return folder.id;
}

/** The folder at the end of `names` under `parentId`, each one made where missing: "Production", then "Gerbers" in it. */
export async function ensureFolders(projectId: number, parentId: number | null, names: readonly string[]): Promise<number | null> {
  if (pathTo(await treeOf(projectId), parentId).length + names.length > MAX_FOLDER_DEPTH) throw new ApiError('invalidInput', 400);
  let at = parentId;
  for (const name of names) {
    const beside = await prisma.projectFolder.findMany({ where: { project_id: projectId, parent_id: at }, select: { id: true, name: true } });
    const there = beside.find(folder => sameName(folder.name, name));
    at = there ? there.id : (await prisma.projectFolder.create({ data: { project_id: projectId, parent_id: at, name }, select: { id: true } })).id;
  }
  return at;
}

/** A new, empty folder. Its name can't be one a folder beside it has. */
export async function createFolder(projectId: number, parentId: number | null, name: string): Promise<void> {
  const tree = await treeOf(projectId);
  if (pathTo(tree, parentId).length >= MAX_FOLDER_DEPTH) throw new ApiError('invalidInput', 400);
  if (tree.some(folder => folder.parentId === parentId && sameName(folder.name, name))) throw new ApiError('nameTaken', 409);
  await prisma.projectFolder.create({ data: { project_id: projectId, parent_id: parentId, name } });
}

/** A new name, a new place, or both. A folder can't go inside itself, and can't take the name of one it would sit beside. */
export async function changeFolder(projectId: number, folderId: number, changes: { name?: string; parentId?: number | null }): Promise<void> {
  const tree = await treeOf(projectId);
  const folder = tree.find(other => other.id === folderId);
  if (!folder) throw new ApiError('notFound', 404);
  const parentId = changes.parentId === undefined ? folder.parentId : changes.parentId;
  const name = changes.name ?? folder.name;
  if (parentId !== null && withDescendants(tree, folderId).has(parentId)) throw new ApiError('invalidInput', 400);
  if (pathTo(tree, parentId).length + 1 + levelsUnder(tree, folderId) > MAX_FOLDER_DEPTH) throw new ApiError('invalidInput', 400);
  if (tree.some(other => other.id !== folderId && other.parentId === parentId && sameName(other.name, name))) throw new ApiError('nameTaken', 409);
  await prisma.projectFolder.update({ where: { id: folderId }, data: { name, parent_id: parentId } });
}

/** The folder goes for good, with every folder and file in it. */
export async function removeFolder(projectId: number, folderId: number): Promise<void> {
  const tree = await treeOf(projectId);
  if (!tree.some(folder => folder.id === folderId)) throw new ApiError('notFound', 404);
  const files = await prisma.projectFile.findMany({ where: { project_id: projectId, folder_id: { in: [...withDescendants(tree, folderId)] } }, select: { storage_key: true } });
  // The rows of what is inside go with it.
  await prisma.projectFolder.delete({ where: { id: folderId } });
  await removeStored(files.map(file => file.storage_key));
}

/** Where every file of a project sits in a zip of it: its folders' names, then a name nothing else in that folder has. */
export async function zipEntries(projectId: number, folderId: number | null): Promise<Array<{ path: string; modified: Date; key: string; size: number }>> {
  const tree = await treeOf(projectId);
  const inside = folderId === null ? null : withDescendants(tree, folderId);
  const files = await prisma.projectFile.findMany({
    where: { project_id: projectId, ...(inside ? { folder_id: { in: [...inside] } } : {}) },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  // A folder's zip starts at the folder: what is above it is left out of the paths.
  const skip = folderId === null ? 0 : pathTo(tree, folderId).length;
  const taken = new Set<string>();
  return files.map(file => {
    const folders = pathTo(tree, file.folder_id).slice(skip).map(folder => folder.name.replace(/\//g, '_'));
    const dot = file.name.lastIndexOf('.');
    let path = [...folders, file.name].join('/');
    for (let count = 2; taken.has(path.toLowerCase()); count++) {
      const name = dot > 0 ? `${file.name.slice(0, dot)} (${count})${file.name.slice(dot)}` : `${file.name} (${count})`;
      path = [...folders, name].join('/');
    }
    taken.add(path.toLowerCase());
    return { path, modified: file.created_at, key: file.storage_key, size: Number(file.size) };
  });
}
