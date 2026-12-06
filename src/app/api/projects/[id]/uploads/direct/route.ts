import { NextRequest, NextResponse } from 'next/server';

import { prisma } from '@/lib/prisma';
import { fileDto } from '@/modules/projects/lib/dto';
import { receiveFile } from '@/modules/projects/lib/files';
import { folderIn } from '@/modules/projects/lib/folders';
import { touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';

/**
 * A file for the project as the upload engine sends one: the raw bytes of the
 * request, its name in `X-File-Name`, its type in `X-File-Type` and the folder
 * it goes in as `X-Parent-Id`, "root" for the top of the project's files.
 * Answers with the file alone: the page reads the project again once a burst settles.
 */
export async function POST(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'uploadFailed', async ({ user, projectId }) => {
    const folderId = await folderIn(projectId, request.headers.get('x-parent-id'));
    const file = await receiveFile(request, user.id, projectId, folderId);
    await touch(prisma, projectId);
    return NextResponse.json(fileDto(file), { status: 201 });
  });
}
