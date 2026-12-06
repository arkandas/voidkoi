import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { removeStored } from '@/modules/projects/lib/files';
import { folderIn } from '@/modules/projects/lib/folders';
import { cleanFileName } from '@/modules/projects/lib/names';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';

/** A new name, a new folder or both: `{ name, folderId }`, each only when it changes. A null `folderId` is the top of the project's files. */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId, itemId }) => {
    const body = await readJson(request);
    if (!body || (body.name === undefined && body.folderId === undefined)) return apiError('invalidInput', 400);
    const data: { name?: string; folder_id?: number | null } = {};
    if (body.name !== undefined) {
      const name = cleanFileName(body.name);
      if (!name) return apiError('invalidName', 400);
      data.name = name;
    }
    if (body.folderId !== undefined) data.folder_id = await folderIn(projectId, body.folderId);
    const { count } = await prisma.projectFile.updateMany({ where: { id: itemId, project_id: projectId }, data });
    if (count === 0) return apiError('notFound', 404);
    return detailResponse(user.id, projectId);
  });
}

/** The file goes for good, from the log entries and releases that showed it too. */
export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId, itemId }) => {
    const file = await prisma.projectFile.findFirst({ where: { id: itemId, project_id: projectId }, select: { id: true, storage_key: true } });
    if (!file) return apiError('notFound', 404);
    await prisma.projectFile.delete({ where: { id: file.id } });
    await removeStored([file.storage_key]);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}
