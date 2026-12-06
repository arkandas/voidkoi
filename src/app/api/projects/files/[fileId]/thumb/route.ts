import { NextRequest } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { serveThumbnail } from '@/modules/projects/lib/files';
import { ownProject } from '@/modules/projects/lib/projects';

/** The small copy of a picture. A project in the trash still shows its picture there. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).fileId);
    const file = id ? await prisma.projectFile.findFirst({ where: { id, project: ownProject(user.id) } }) : null;
    if (!file) return new Response(null, { status: 404 });
    return serveThumbnail(request, file);
  });
}
