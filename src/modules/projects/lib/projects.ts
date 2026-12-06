import { NextResponse } from 'next/server';

import type { Prisma, User } from '@/generated/prisma/client';
import { apiError } from '@/lib/api-errors';
import { prisma, type Tx } from '@/lib/prisma';
import type { ProjectDetail, ProjectsNav, ProjectSummary } from '@/modules/projects/lib/api-types';
import { detailDto, detailInclude, refDto, refSelect, summaryDto, summaryInclude } from '@/modules/projects/lib/dto';
import { maxUploadBytes } from '@/modules/projects/lib/limits';
import { defaultCurrency, isCurrency, type Currency } from '@/modules/projects/lib/money';

/** Where a project is: among the ones in hand, put away, or in the trash. */
export const PLACES = ['active', 'archive', 'trash'] as const;
export type Place = (typeof PLACES)[number];

export function isPlace(value: unknown): value is Place {
  return typeof value === 'string' && (PLACES as readonly string[]).includes(value);
}

/**
 * Where-clauses that keep every query to the signed-in account's own projects.
 * A project in the trash is only reached to restore or delete it.
 */
export function ownProject(userId: number, id?: number): Prisma.ProjectWhereInput {
  return { ...(id === undefined ? {} : { id }), user_id: userId };
}

export function liveProject(userId: number, id?: number): Prisma.ProjectWhereInput {
  return { ...ownProject(userId, id), deleted_at: null };
}

function inPlace(userId: number, place: Place): Prisma.ProjectWhereInput {
  if (place === 'trash') return { user_id: userId, deleted_at: { not: null } };
  return { ...liveProject(userId), archived_at: place === 'archive' ? { not: null } : null };
}

export async function listProjects(userId: number, place: Place): Promise<ProjectSummary[]> {
  const projects = await prisma.project.findMany({
    where: inPlace(userId, place),
    include: summaryInclude,
    orderBy: [{ activity_at: 'desc' }, { id: 'desc' }],
  });
  return projects.map(summaryDto);
}

/** One of the account's projects with everything in it. Null when it isn't theirs or is in the trash. */
export async function projectDetail(userId: number, id: number): Promise<ProjectDetail | null> {
  const project = await prisma.project.findFirst({ where: liveProject(userId, id), include: detailInclude });
  return project ? detailDto(project) : null;
}

/** The project as it is now, which every change to it answers with. */
export async function detailResponse(userId: number, id: number, status = 200): Promise<Response> {
  const project = await projectDetail(userId, id);
  return project ? NextResponse.json(project, { status }) : apiError('notFound', 404);
}

/** A project's name alone, for the page's title in the browser. */
export async function projectName(userId: number, id: number): Promise<string | null> {
  const project = await prisma.project.findFirst({ where: liveProject(userId, id), select: { name: true } });
  return project?.name ?? null;
}

/** Notes that something in a project changed, which is what the tracker sorts by. */
export async function touch(db: Tx | typeof prisma, projectId: number): Promise<void> {
  await db.project.update({ where: { id: projectId }, data: { activity_at: new Date() } });
}

/** The currency the account prices its parts in: the one it picked, or the usual one for its language. */
export async function currencyOf(user: Pick<User, 'id' | 'locale'>): Promise<Currency> {
  const settings = await prisma.projectSettings.findUnique({ where: { user_id: user.id } });
  return isCurrency(settings?.currency) ? settings.currency : defaultCurrency(user.locale);
}

export async function navOf(user: Pick<User, 'id' | 'locale'>): Promise<ProjectsNav> {
  const current: Prisma.ProjectWhereInput = { ...liveProject(user.id), archived_at: null };
  const [currency, limit, toOrder, pinned] = await Promise.all([
    currencyOf(user),
    maxUploadBytes(),
    prisma.projectPart.count({ where: { status: 'TO_ORDER', project: current } }),
    prisma.project.findMany({ where: { ...current, pinned: true }, select: refSelect, orderBy: [{ name: 'asc' }, { id: 'asc' }] }),
  ]);
  return { currency, maxUploadBytes: limit, toOrder, pinned: pinned.map(refDto) };
}
