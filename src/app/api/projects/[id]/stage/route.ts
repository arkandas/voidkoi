import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { detailResponse } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { moveTo } from '@/modules/projects/lib/stages';
import { INVALID, dayFrom, dayOf, isStage, toDate } from '@/modules/projects/lib/validate';

/** Moves the project to a stage: `{ stage, day? }`. The log notes it, and a project on hold is picked up again. */
export async function PUT(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    const day = dayFrom(body?.day);
    if (!isStage(body?.stage)) return apiError('invalidStage', 400);
    if (day === INVALID) return apiError('invalidInput', 400);
    const stage = body.stage;

    await prisma.$transaction(async tx => {
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId } });
      if (project.stage === stage) return;
      const read = (date: Date | null) => (date ? dayOf(date) : null);
      const days = moveTo(
        { IDEA: read(project.idea_on), DESIGN: read(project.design_on), BUILD: read(project.build_on), TEST: read(project.test_on), DONE: read(project.done_on) },
        stage,
        day,
      );
      const date = (value: string | null) => (value ? toDate(value) : null);
      await tx.project.update({
        where: { id: projectId },
        data: {
          stage,
          idea_on: date(days.IDEA),
          design_on: date(days.DESIGN),
          build_on: date(days.BUILD),
          test_on: date(days.TEST),
          done_on: date(days.DONE),
          hold_since: null,
          hold_reason: null,
          activity_at: new Date(),
        },
      });
      await tx.projectEntry.create({ data: { project_id: projectId, kind: 'STAGE', stage, day: toDate(day) } });
    });
    return detailResponse(user.id, projectId);
  });
}
