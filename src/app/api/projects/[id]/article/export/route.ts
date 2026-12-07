import { NextRequest } from 'next/server';

import { prisma } from '@/lib/prisma';
import { articleFileIds, exportArticle, mediaName } from '@/modules/projects/lib/article';
import { previewSize } from '@/modules/projects/lib/files';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { zipResponse, type ZipEntry } from '@/modules/projects/lib/zip';

/**
 * The article as a download for somewhere else: `article.md`, and beside it
 * a `media` folder with every file of the project the article shows or links to.
 * A photo no browser shows as it is, like one from an iPhone, goes in as its
 * WebP copy, so it shows wherever the article goes.
 */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', async ({ projectId }) => {
    const [project, article, files] = await Promise.all([
      prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } }),
      prisma.projectArticle.findUnique({ where: { project_id: projectId } }),
      prisma.projectFile.findMany({ where: { project_id: projectId } }),
    ]);
    const title = article?.title || project.name;
    // The size of the copy each such photo leaves as. Looked up for the files the article names only.
    const copies = new Map<number, number>();
    const named = new Set(articleFileIds(article?.content ?? ''));
    for (const file of files) {
      const size = named.has(file.id) ? await previewSize(file) : null;
      if (size !== null) copies.set(file.id, size);
    }
    const exported = exportArticle(
      title,
      article?.content ?? '',
      files.map(file => ({ id: file.id, name: copies.has(file.id) ? `${file.name.replace(/\.[^.]+$/, '')}.webp` : file.name })),
    );
    const entries: ZipEntry[] = [{ path: 'article.md', modified: article?.updated_at ?? new Date(), text: exported.markdown }];
    for (const media of exported.media) {
      const file = files.find(other => other.id === media.id)!;
      const copy = copies.get(file.id);
      if (copy === undefined) entries.push({ path: media.path, modified: file.created_at, key: file.storage_key, size: Number(file.size) });
      else entries.push({ path: media.path, modified: file.created_at, key: file.storage_key, size: copy, copy: 'previews' });
    }
    return zipResponse(entries, `${mediaName(title)}.zip`);
  });
}
