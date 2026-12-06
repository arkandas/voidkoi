import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { changeFolder, folderIn, removeFolder } from '@/modules/projects/lib/folders';
import { cleanFileName } from '@/modules/projects/lib/names';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';

/** A new name, a new place or both: `{ name, parentId }`, each only when it changes. A null `parentId` is the top of the project's files. */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId, itemId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes: { name?: string; parentId?: number | null } = {};
    if (body.name !== undefined) {
      const name = cleanFileName(body.name);
      if (!name) return apiError('invalidName', 400);
      changes.name = name;
    }
    if (body.parentId !== undefined) changes.parentId = await folderIn(projectId, body.parentId);
    await changeFolder(projectId, itemId, changes);
    return detailResponse(user.id, projectId);
  });
}

/** The folder goes for good, with every folder and file in it. */
export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId, itemId }) => {
    await removeFolder(projectId, itemId);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}
