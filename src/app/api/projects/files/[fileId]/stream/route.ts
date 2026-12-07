import { NextRequest } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { streamResponse } from '@/modules/projects/lib/play';
import { liveProject } from '@/modules/projects/lib/projects';

/** A video or a sound of one of the account's projects converted for the browser as it plays, from `?t=` seconds. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).fileId);
    const file = id ? await prisma.projectFile.findFirst({ where: { id, project: liveProject(user.id) } }) : null;
    if (!file) return new Response(null, { status: 404 });
    return streamResponse(request, file);
  });
}
