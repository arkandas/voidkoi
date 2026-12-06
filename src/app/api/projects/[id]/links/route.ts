import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readLink } from '@/modules/projects/lib/inputs';
import { detailResponse } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID } from '@/modules/projects/lib/validate';

/** A new link, last in the list: `{ label, url }`. The address is a web address or a path inside this suite. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readLink({ label: body.label ?? '', url: body.url ?? '' });
    if (changes === MISSING) return apiError('missingFields', 400);
    if (changes === INVALID) return apiError('invalidInput', 400);
    const last = await prisma.projectLink.findFirst({ where: { project_id: projectId }, orderBy: { position: 'desc' }, select: { position: true } });
    await prisma.projectLink.create({ data: { project_id: projectId, label: changes.label!, url: changes.url!, position: (last?.position ?? -1) + 1 } });
    return detailResponse(user.id, projectId, 201);
  });
}
