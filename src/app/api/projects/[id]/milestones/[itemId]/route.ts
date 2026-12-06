import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readMilestone } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, dayFrom, toDate } from '@/modules/projects/lib/validate';

/**
 * Changes a milestone's title, stage or due day, or ticks it: `{ done, day? }`.
 * Reaching one is noted in the log, and the note goes when the tick does.
 */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId, itemId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readMilestone(body);
    const day = dayFrom(body.day);
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID || day === INVALID || (body.done !== undefined && typeof body.done !== 'boolean')) return apiError('invalidInput', 400);
    const done = body.done as boolean | undefined;

    const found = await prisma.$transaction(async tx => {
      const milestone = await tx.projectMilestone.findFirst({ where: { id: itemId, project_id: projectId } });
      if (!milestone) return false;
      const reached = done === true && milestone.done_on === null;
      const reopened = done === false && milestone.done_on !== null;
      await tx.projectMilestone.update({
        where: { id: itemId },
        data: { ...changes, ...(reached ? { done_on: toDate(day) } : reopened ? { done_on: null } : {}) },
      });
      if (reached) await tx.projectEntry.create({ data: { project_id: projectId, kind: 'MILESTONE', milestone_id: itemId, day: toDate(day) } });
      if (reopened) await tx.projectEntry.deleteMany({ where: { project_id: projectId, milestone_id: itemId } });
      await touch(tx, projectId);
      return true;
    });
    if (!found) return apiError('notFound', 404);
    return detailResponse(user.id, projectId);
  });
}

export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId, itemId }) => {
    const { count } = await prisma.projectMilestone.deleteMany({ where: { id: itemId, project_id: projectId } });
    if (count === 0) return apiError('notFound', 404);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}
