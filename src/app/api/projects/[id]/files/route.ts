import { NextRequest, NextResponse } from 'next/server';

import { fileDto } from '@/modules/projects/lib/dto';
import { receiveFile } from '@/modules/projects/lib/files';
import { projectDetail, touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { prisma } from '@/lib/prisma';

/**
 * A file for the project, as the raw bytes of the request, streamed to disk.
 * Its name comes in `X-File-Name`, URL-encoded, and its type in `X-File-Type`.
 * Answers with the file and the project as it is now.
 */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'uploadFailed', async ({ user, projectId }) => {
    const file = await receiveFile(request, user.id, projectId);
    await touch(prisma, projectId);
    return NextResponse.json({ file: fileDto(file), project: await projectDetail(user.id, projectId) }, { status: 201 });
  });
}
