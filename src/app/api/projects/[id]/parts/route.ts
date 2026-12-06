import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readIds, readPart } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS } from '@/modules/projects/lib/validate';

/** A new part, last in the list: `{ name }` with any of its other fields. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readPart({ ...body, name: body.name ?? '' });
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID) return apiError('invalidInput', 400);
    const last = await prisma.projectPart.findFirst({ where: { project_id: projectId }, orderBy: { position: 'desc' }, select: { position: true } });
    await prisma.projectPart.create({ data: { ...changes, name: changes.name!, project_id: projectId, position: (last?.position ?? -1) + 1 } });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId, 201);
  });
}

/**
 * The same change to many parts at once: `{ ids, changes }`, where the changes
 * are any of a part's fields but its name, which is each part's own.
 */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    const ids = readIds(body?.ids, LIMITS.imported);
    const asked = body?.changes;
    if (ids === INVALID || ids.length === 0 || typeof asked !== 'object' || asked === null || Array.isArray(asked)) return apiError('invalidInput', 400);
    const changes = readPart(asked as Record<string, unknown>);
    if (changes === INVALID || changes === MISSING || changes.name !== undefined) return apiError('invalidInput', 400);
    if (Object.keys(changes).length === 0) return apiError('missingFields', 400);
    await prisma.projectPart.updateMany({ where: { id: { in: ids }, project_id: projectId }, data: changes });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}

/** Takes many parts off the list at once: `{ ids }`. */
export async function DELETE(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId }) => {
    const ids = readIds((await readJson(request))?.ids, LIMITS.imported);
    if (ids === INVALID || ids.length === 0) return apiError('invalidInput', 400);
    await prisma.projectPart.deleteMany({ where: { id: { in: ids }, project_id: projectId } });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}
