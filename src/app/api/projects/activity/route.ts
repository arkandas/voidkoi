import { NextResponse } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import type { ActivityItem } from '@/modules/projects/lib/api-types';
import { ENTRY_ORDER, entryDto, entryInclude, refDto, refSelect } from '@/modules/projects/lib/dto';
import { liveProject } from '@/modules/projects/lib/projects';

/** How many entries the page shows. */
const LATEST = 80;

/** The latest log entries of every project in hand, newest first. */
export async function GET() {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const entries = await prisma.projectEntry.findMany({
      where: { project: { ...liveProject(user.id), archived_at: null } },
      orderBy: ENTRY_ORDER,
      take: LATEST,
      include: { ...entryInclude, project: { select: refSelect } },
    });
    return NextResponse.json(entries.map((entry): ActivityItem => ({ project: refDto(entry.project), entry: entryDto(entry) })));
  });
}
