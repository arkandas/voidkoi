import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readMilestone } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID } from '@/modules/projects/lib/validate';

/** A new milestone, last in its stage: `{ stage, title, due? }`. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readMilestone({ ...body, title: body.title ?? '' });
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID || !changes.stage) return apiError('invalidInput', 400);

    const last = await prisma.projectMilestone.findFirst({
      where: { project_id: projectId, stage: changes.stage },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    await prisma.projectMilestone.create({
      data: { project_id: projectId, stage: changes.stage, title: changes.title!, due_on: changes.due_on ?? null, position: (last?.position ?? -1) + 1 },
    });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId, 201);
  });
}
