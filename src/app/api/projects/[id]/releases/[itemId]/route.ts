import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readIds, readRelease } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS } from '@/modules/projects/lib/validate';

/** Changes a release, its files included when `fileIds` is sent. The log's note of it follows the day it came out. */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId, itemId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readRelease(body);
    const fileIds = body.fileIds === undefined ? null : readIds(body.fileIds, LIMITS.attached);
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID || fileIds === INVALID) return apiError('invalidInput', 400);
    if (fileIds) {
      const own = await prisma.projectFile.count({ where: { id: { in: fileIds }, project_id: projectId } });
      if (own !== fileIds.length) return apiError('invalidInput', 400);
    }

    const found = await prisma.$transaction(async tx => {
      const existing = await tx.projectRelease.findFirst({ where: { id: itemId, project_id: projectId }, select: { id: true } });
      if (!existing) return false;
      const release = await tx.projectRelease.update({
        where: { id: itemId },
        data: { ...changes, ...(fileIds ? { files: { deleteMany: {}, create: fileIds.map(id => ({ file_id: id })) } } : {}) },
      });
      await tx.projectEntry.deleteMany({ where: { project_id: projectId, release_id: itemId } });
      if (release.released_on) {
        await tx.projectEntry.create({ data: { project_id: projectId, kind: 'RELEASE', release_id: itemId, day: release.released_on } });
      }
      await touch(tx, projectId);
      return true;
    });
    if (!found) return apiError('notFound', 404);
    return detailResponse(user.id, projectId);
  });
}

/** The release goes, with its note in the log. Its files stay with the project. */
export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ user, projectId, itemId }) => {
    const { count } = await prisma.projectRelease.deleteMany({ where: { id: itemId, project_id: projectId } });
    if (count === 0) return apiError('notFound', 404);
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId);
  });
}
