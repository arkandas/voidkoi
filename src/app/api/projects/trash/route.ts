import { NextResponse } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { removeStored } from '@/modules/projects/lib/files';

/** Empties the trash: every project in it goes for good, with its files. */
export async function DELETE() {
  return handle('deleteFailed', async () => {
    const user = await requireUser();
    const where = { user_id: user.id, deleted_at: { not: null } };
    const files = await prisma.projectFile.findMany({ where: { project: where }, select: { storage_key: true } });
    const { count } = await prisma.project.deleteMany({ where });
    await removeStored(files.map(file => file.storage_key));
    return NextResponse.json({ deleted: count });
  });
}
