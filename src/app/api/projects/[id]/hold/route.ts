import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { detailResponse } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS, dayFrom, optionalLine, toDate } from '@/modules/projects/lib/validate';

/** Puts the project on hold, with why, or picks it up again: `{ hold, reason?, day? }`. The log notes either. */
export async function PUT(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    const day = dayFrom(body?.day);
    const reason = optionalLine(body?.reason, LIMITS.holdReason);
    if (typeof body?.hold !== 'boolean' || day === INVALID || reason === INVALID) return apiError('invalidInput', 400);
    const hold = body.hold;

    await prisma.$transaction(async tx => {
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { hold_since: true } });
      if ((project.hold_since !== null) === hold) return;
      await tx.project.update({
        where: { id: projectId },
        data: { hold_since: hold ? toDate(day) : null, hold_reason: hold ? (reason ?? '') : null, activity_at: new Date() },
      });
      await tx.projectEntry.create({ data: { project_id: projectId, kind: hold ? 'HOLD' : 'RESUME', text: hold ? (reason ?? '') : '', day: toDate(day) } });
    });
    return detailResponse(user.id, projectId);
  });
}
