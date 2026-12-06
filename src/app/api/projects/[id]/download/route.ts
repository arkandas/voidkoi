import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { zipEntries } from '@/modules/projects/lib/folders';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { zipResponse } from '@/modules/projects/lib/zip';

/** Every file of the project in one zip, in its folders. */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', async ({ projectId }) => {
    const [project, entries] = await Promise.all([prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } }), zipEntries(projectId, null)]);
    if (entries.length === 0) return apiError('notFound', 404);
    return zipResponse(entries, `${project.name}.zip`);
  });
}
