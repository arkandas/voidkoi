import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { splitFolderPath } from '@/modules/projects/lib/folder-tree';
import { ensureFolders, folderIn } from '@/modules/projects/lib/folders';
import { touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';

/**
 * The folders of a dropped folder's path, made where missing: `{ parentId, path }`,
 * as the upload engine asks before it sends what is in them. Answers with the
 * deepest one, or with no folder for an empty path.
 */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ projectId }) => {
    const body = await readJson(request);
    const names = splitFolderPath(body?.path);
    if (!names) return apiError('invalidName', 400);
    const id = await ensureFolders(projectId, await folderIn(projectId, body?.parentId), names);
    await touch(prisma, projectId);
    return NextResponse.json({ folder: id === null ? null : { id } });
  });
}
