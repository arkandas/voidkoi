import { NextRequest, NextResponse } from 'next/server';

import { apiError, handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';

/** Takes a project out of the trash, back to where it was. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle('restoreFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).id);
    const { count } = await prisma.project.updateMany({ where: { id: id ?? 0, user_id: user.id, deleted_at: { not: null } }, data: { deleted_at: null } });
    if (count === 0) return apiError('notFound', 404);
    return NextResponse.json({ restored: true });
  });
}
