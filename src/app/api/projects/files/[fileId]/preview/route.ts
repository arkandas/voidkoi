import { NextRequest } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { servePreview } from '@/modules/projects/lib/files';
import { liveProject } from '@/modules/projects/lib/projects';

/** The copy the viewer shows of a photo no browser shows as it is, like one from an iPhone. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).fileId);
    const file = id ? await prisma.projectFile.findFirst({ where: { id, project: liveProject(user.id) } }) : null;
    if (!file) return new Response(null, { status: 404 });
    return servePreview(request, file);
  });
}
