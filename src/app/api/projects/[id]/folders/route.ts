import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { createFolder, folderIn } from '@/modules/projects/lib/folders';
import { cleanFileName } from '@/modules/projects/lib/names';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';

/** A new, empty folder: `{ name, parentId }`, with no `parentId` for the top of the project's files. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    const name = cleanFileName(body?.name);
    if (!name) return apiError('invalidName', 400);
    await createFolder(projectId, await folderIn(projectId, body?.parentId), name);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId, 201);
  });
}
