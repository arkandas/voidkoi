import { NextRequest } from 'next/server';

import { prisma } from '@/lib/prisma';
import { exportArticle, mediaName } from '@/modules/projects/lib/article';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { zipResponse, type ZipEntry } from '@/modules/projects/lib/zip';

/**
 * The article as a download for somewhere else: `article.md`, and beside it
 * a `media` folder with every file of the project the article shows or links to.
 */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', async ({ projectId }) => {
    const [project, article, files] = await Promise.all([
      prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } }),
      prisma.projectArticle.findUnique({ where: { project_id: projectId } }),
      prisma.projectFile.findMany({ where: { project_id: projectId } }),
    ]);
    const title = article?.title || project.name;
    const exported = exportArticle(title, article?.content ?? '', files);
    const entries: ZipEntry[] = [{ path: 'article.md', modified: article?.updated_at ?? new Date(), text: exported.markdown }];
    for (const media of exported.media) {
      const file = files.find(other => other.id === media.id)!;
      entries.push({ path: media.path, modified: file.created_at, key: file.storage_key, size: Number(file.size) });
    }
    return zipResponse(entries, `${mediaName(title)}.zip`);
  });
}
