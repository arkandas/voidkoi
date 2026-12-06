import { NextResponse } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import type { OrderItem } from '@/modules/projects/lib/api-types';
import { partDto, refDto, refSelect } from '@/modules/projects/lib/dto';
import { liveProject } from '@/modules/projects/lib/projects';

/** The parts still to buy, across every project in hand, by supplier. */
export async function GET() {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const parts = await prisma.projectPart.findMany({
      where: { status: 'TO_ORDER', project: { ...liveProject(user.id), archived_at: null } },
      orderBy: [{ supplier: 'asc' }, { project_id: 'asc' }, { position: 'asc' }, { id: 'asc' }],
      include: { project: { select: refSelect } },
    });
    return NextResponse.json(parts.map((part): OrderItem => ({ project: refDto(part.project), part: partDto(part) })));
  });
}
