import { NextRequest, NextResponse } from 'next/server';

import { apiError, handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { removeStored } from '@/modules/projects/lib/files';

/** Deletes a project in the trash for good, with its files. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle('deleteFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).id);
    const where = { id: id ?? 0, user_id: user.id, deleted_at: { not: null } };
    const files = await prisma.projectFile.findMany({ where: { project: where }, select: { storage_key: true } });
    const { count } = await prisma.project.deleteMany({ where });
    if (count === 0) return apiError('notFound', 404);
    await removeStored(files.map(file => file.storage_key));
    return NextResponse.json({ deleted: true });
  });
}
