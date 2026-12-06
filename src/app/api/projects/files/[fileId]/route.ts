import { NextRequest } from 'next/server';

import { handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { serveFile } from '@/modules/projects/lib/files';
import { liveProject } from '@/modules/projects/lib/projects';

/** One of the account's project files. Shown in the page when a browser can, unless `?download` asks for the file itself. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  return handle('loadFailed', async () => {
    const user = await requireUser();
    const id = parseId((await params).fileId);
    const file = id ? await prisma.projectFile.findFirst({ where: { id, project: liveProject(user.id) } }) : null;
    if (!file) return new Response(null, { status: 404 });
    return serveFile(request, file, request.nextUrl.searchParams.has('download'));
  });
}
