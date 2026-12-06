import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { zipEntries } from '@/modules/projects/lib/folders';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { zipResponse } from '@/modules/projects/lib/zip';

/** A folder as one zip, with the folders inside it. */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', async ({ projectId, itemId }) => {
    const folder = await prisma.projectFolder.findFirst({ where: { id: itemId, project_id: projectId }, select: { name: true } });
    if (!folder) return apiError('notFound', 404);
    const entries = await zipEntries(projectId, itemId);
    if (entries.length === 0) return apiError('notFound', 404);
    return zipResponse(entries, `${folder.name}.zip`);
  });
}
