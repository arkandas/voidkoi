import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { readEntry, readIds } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS, dayFrom, toDate } from '@/modules/projects/lib/validate';

/** A new entry in the log: `{ kind, text, day?, fileIds? }`. It needs words or a file. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readEntry({ ...body, day: undefined, solved: undefined });
    const day = dayFrom(body.day);
    const fileIds = readIds(body.fileIds, LIMITS.attached);
    if (changes === INVALID || day === INVALID || fileIds === INVALID) return apiError('invalidInput', 400);
    if (!changes.text && fileIds.length === 0) return apiError('missingFields', 400);
    const own = await prisma.projectFile.count({ where: { id: { in: fileIds }, project_id: projectId } });
    if (own !== fileIds.length) return apiError('invalidInput', 400);

    await prisma.projectEntry.create({
      data: {
        project_id: projectId,
        kind: changes.kind ?? 'NOTE',
        text: changes.text ?? '',
        day: toDate(day),
        files: { create: fileIds.map((id, position) => ({ file_id: id, position })) },
      },
    });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId, 201);
  });
}
