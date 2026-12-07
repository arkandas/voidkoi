import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { parseId } from '@/lib/validate';
import { isPicture } from '@/modules/projects/lib/file-groups';
import { MISSING, readProject } from '@/modules/projects/lib/inputs';
import { detailResponse } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { miniatureOf } from '@/modules/projects/lib/serving';
import { INVALID } from '@/modules/projects/lib/validate';

/** The project with its milestones, log, parts, files, releases and links. */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', ({ user, projectId }) => detailResponse(user.id, projectId));
}

/** Changes any of name, summary, about, kinds, target, budget, tags, pinned, archived, coverId and partColumns. */
export async function PATCH(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readProject(body);
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID) return apiError('invalidInput', 400);

    let cover: { cover_id?: number | null } = {};
    if (body.coverId !== undefined) {
      const coverId = body.coverId === null ? null : parseId(body.coverId);
      // Only one of its own pictures can be on its card.
      const file = coverId ? await prisma.projectFile.findFirst({ where: { id: coverId, project_id: projectId }, select: { id: true, mime: true, has_thumbnail: true } }) : null;
      const picture = file && isPicture({ mime: file.mime, thumbnail: miniatureOf(file.mime, file.has_thumbnail) !== null }) ? file : null;
      if (body.coverId !== null && !picture) return apiError('invalidInput', 400);
      cover = { cover_id: picture?.id ?? null };
    }

    await prisma.project.update({ where: { id: projectId }, data: { ...changes, ...cover, activity_at: new Date() } });
    return detailResponse(user.id, projectId);
  });
}

/** Into the trash, where it stays until it is restored or deleted for good. */
export async function DELETE(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'deleteFailed', async ({ projectId }) => {
    await prisma.project.update({ where: { id: projectId }, data: { deleted_at: new Date(), pinned: false } });
    return NextResponse.json({ deleted: true });
  });
}
