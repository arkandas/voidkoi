import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { readEntry } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID } from '@/modules/projects/lib/validate';

/** What a person wrote, as opposed to what the app noted: only that can be changed or deleted here. */
const WRITTEN = { in: ['NOTE', 'DECISION', 'PROBLEM'] as Array<'NOTE' | 'DECISION' | 'PROBLEM'> };

/** Changes an entry's words, kind or day, or says a problem is solved. */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId, itemId }) => {
    const body = await readJson(request);
    const changes = body ? readEntry(body) : INVALID;
    if (changes === INVALID) return apiError('invalidInput', 400);
    const { count } = await prisma.projectEntry.updateMany({ where: { id: itemId, project_id: projectId, kind: WRITTEN }, data: changes });
    if (count === 0) return apiError('notFound', 404);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}

/** The entry goes. Files it showed stay with the project. */
export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId, itemId }) => {
    const { count } = await prisma.projectEntry.deleteMany({ where: { id: itemId, project_id: projectId, kind: WRITTEN } });
    if (count === 0) return apiError('notFound', 404);
    return detailResponse(user.id, projectId);
  });
}
