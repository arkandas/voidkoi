import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readIds, readRelease } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS } from '@/modules/projects/lib/validate';

/** A new release: `{ name, kind, releasedOn?, plannedOn?, notes?, fileIds? }`. One that is out is noted in the log. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readRelease({ ...body, name: body.name ?? '' });
    const fileIds = readIds(body.fileIds, LIMITS.attached);
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID || fileIds === INVALID || !changes.kind) return apiError('invalidInput', 400);
    const own = await prisma.projectFile.count({ where: { id: { in: fileIds }, project_id: projectId } });
    if (own !== fileIds.length) return apiError('invalidInput', 400);

    await prisma.$transaction(async tx => {
      const release = await tx.projectRelease.create({
        data: { ...changes, name: changes.name!, kind: changes.kind!, project_id: projectId, files: { create: fileIds.map(id => ({ file_id: id })) } },
      });
      if (release.released_on) {
        await tx.projectEntry.create({ data: { project_id: projectId, kind: 'RELEASE', release_id: release.id, day: release.released_on } });
      }
      await touch(tx, projectId);
    });
    return detailResponse(user.id, projectId, 201);
  });
}
