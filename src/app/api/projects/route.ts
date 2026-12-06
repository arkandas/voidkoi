import { NextRequest, NextResponse } from 'next/server';

import { apiError, handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { requireUser } from '@/lib/session';
import { MISSING, readProject } from '@/modules/projects/lib/inputs';
import { detailResponse, isPlace, listProjects } from '@/modules/projects/lib/projects';
import { NO_STAGE_DAYS, moveTo } from '@/modules/projects/lib/stages';
import { INVALID, dayFrom, isStage, toDate } from '@/modules/projects/lib/validate';

/** The account's projects in one place: those in hand (`active`, the default), the archive or the trash. */
export async function GET(request: NextRequest) {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const place = request.nextUrl.searchParams.get('place') ?? 'active';
    if (!isPlace(place)) return apiError('invalidInput', 400);
    return NextResponse.json(await listProjects(user.id, place));
  });
}

/** A new project: `{ name, kinds, summary?, stage?, target?, day? }`. It starts as an idea unless a stage is given. */
export async function POST(request: NextRequest) {
  return handle('saveFailed', async () => {
    const user = await requireUser();
    const body = await readJson(request);
    if (!body) return apiError('invalidInput', 400);
    const changes = readProject({ ...body, name: body.name ?? '', kinds: body.kinds ?? [], archived: undefined, pinned: undefined });
    if (changes === MISSING) return apiError('missingFields', 400);
    const stage = body.stage ?? 'IDEA';
    const day = dayFrom(body.day);
    if (changes === INVALID || !isStage(stage) || day === INVALID) return apiError('invalidInput', 400);

    const days = moveTo(NO_STAGE_DAYS, stage, day);
    const date = (value: string | null) => (value ? toDate(value) : null);
    const project = await prisma.project.create({
      data: {
        ...changes,
        name: changes.name!,
        kinds: changes.kinds!,
        user_id: user.id,
        stage,
        idea_on: date(days.IDEA),
        design_on: date(days.DESIGN),
        build_on: date(days.BUILD),
        test_on: date(days.TEST),
        done_on: date(days.DONE),
      },
      select: { id: true },
    });
    return detailResponse(user.id, project.id, 201);
  });
}
