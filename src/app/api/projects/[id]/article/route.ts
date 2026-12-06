import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import type { ArticleDto } from '@/modules/projects/lib/api-types';
import { touch } from '@/modules/projects/lib/projects';
import { inProject, type ProjectRouteContext } from '@/modules/projects/lib/route';
import { INVALID, LIMITS, optionalLine, optionalText } from '@/modules/projects/lib/validate';

const describe = (article: { title: string; content: string; updated_at: Date } | null): ArticleDto => ({
  title: article?.title ?? '',
  content: article?.content ?? '',
  updatedAt: article?.updated_at.toISOString() ?? null,
});

/** The project's article, empty until something is written. */
export async function GET(_request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'loadFailed', async ({ projectId }) =>
    NextResponse.json(describe(await prisma.projectArticle.findUnique({ where: { project_id: projectId } }))),
  );
}

/** Saves the article: `{ title, content }`, the content in Markdown. */
export async function PUT(request: NextRequest, context: ProjectRouteContext) {
  return inProject(context, 'saveFailed', async ({ projectId }) => {
    const body = await readJson(request, 2 * 1024 * 1024);
    const title = optionalLine(body?.title, LIMITS.articleTitle);
    const content = optionalText(body?.content, LIMITS.article);
    if (title === INVALID || content === INVALID || title === undefined || content === undefined) return apiError('invalidInput', 400);
    const article = await prisma.projectArticle.upsert({
      where: { project_id: projectId },
      create: { project_id: projectId, title, content },
      update: { title, content },
    });
    await touch(prisma, projectId);
    return NextResponse.json(describe(article));
  });
}
