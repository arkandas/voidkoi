import { NextRequest } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { MISSING, readPart } from '@/modules/projects/lib/inputs';
import { detailResponse, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS } from '@/modules/projects/lib/validate';

/** The parts of a bill of materials, added after the ones already there: `{ parts: [...] }`, each as a new part is sent. */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ user, projectId }) => {
    const body = await readJson(request, 2 * 1024 * 1024);
    if (!Array.isArray(body?.parts) || body.parts.length === 0) return apiError('missingFields', 400);
    if (body.parts.length > LIMITS.imported) return apiError('tooManyParts', 400);

    const rows = [];
    for (const item of body.parts as unknown[]) {
      if (typeof item !== 'object' || item === null) return apiError('invalidInput', 400);
      const part = readPart({ ...(item as Record<string, unknown>), name: (item as Record<string, unknown>).name ?? '' });
      if (part === MISSING || part === INVALID) return apiError('invalidInput', 400);
      rows.push(part);
    }
    const last = await prisma.projectPart.findFirst({ where: { project_id: projectId }, orderBy: { position: 'desc' }, select: { position: true } });
    const start = (last?.position ?? -1) + 1;
    await prisma.projectPart.createMany({
      data: rows.map((part, index) => ({ ...part, name: part.name!, project_id: projectId, position: start + index })),
    });
    await touch(prisma, projectId);
    return detailResponse(user.id, projectId, 201);
  });
}
