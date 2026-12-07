import type { Prisma, ProjectFile, ProjectFolder, ProjectLink, ProjectMilestone, ProjectPart } from '@/generated/prisma/client';
import type {
  EntryDto,
  FileDto,
  FolderDto,
  LinkDto,
  MilestoneDto,
  PartDto,
  ProjectDetail,
  ProjectRef,
  ProjectSummary,
  ReleaseDto,
} from '@/modules/projects/lib/api-types';
import { needsPreview } from '@/lib/file-types';
import { isPartColumn } from '@/modules/projects/lib/part-columns';
import { miniatureOf } from '@/modules/projects/lib/serving';
import { dayOf } from '@/modules/projects/lib/validate';

/** Rows as the API sends them. Server only: it reads Prisma's rows. */

const day = (date: Date | null) => (date ? dayOf(date) : null);

/** Milestones in the order of a project's life: by stage, then as its owner arranged them. */
export const MILESTONE_ORDER = [{ stage: 'asc' as const }, { position: 'asc' as const }, { id: 'asc' as const }];

export const ENTRY_ORDER = [{ day: 'desc' as const }, { id: 'desc' as const }];

export const entryInclude = {
  files: { orderBy: { position: 'asc' }, include: { file: true } },
  milestone: { select: { title: true } },
  release: { select: { name: true } },
} satisfies Prisma.ProjectEntryInclude;

const releaseInclude = { files: { include: { file: true } } } satisfies Prisma.ProjectReleaseInclude;

export const summaryInclude = {
  cover: true,
  milestones: { orderBy: MILESTONE_ORDER },
  releases: { where: { released_on: { not: null } }, orderBy: { released_on: 'asc' }, select: { name: true, released_on: true } },
} satisfies Prisma.ProjectInclude;

export const detailInclude = {
  cover: true,
  milestones: { orderBy: MILESTONE_ORDER },
  entries: { orderBy: ENTRY_ORDER, include: entryInclude },
  parts: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  files: { orderBy: [{ created_at: 'desc' }, { id: 'desc' }] },
  folders: { orderBy: [{ name: 'asc' }, { id: 'asc' }] },
  releases: { include: releaseInclude },
  links: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  article: { select: { project_id: true } },
} satisfies Prisma.ProjectInclude;

export const refSelect = { id: true, name: true, kinds: true, cover: true } satisfies Prisma.ProjectSelect;

type SummaryRow = Prisma.ProjectGetPayload<{ include: typeof summaryInclude }>;
type DetailRow = Prisma.ProjectGetPayload<{ include: typeof detailInclude }>;
type EntryRow = Prisma.ProjectEntryGetPayload<{ include: typeof entryInclude }>;
type ReleaseRow = Prisma.ProjectReleaseGetPayload<{ include: typeof releaseInclude }>;
type RefRow = Prisma.ProjectGetPayload<{ select: typeof refSelect }>;

export function folderDto(folder: ProjectFolder): FolderDto {
  return { id: folder.id, name: folder.name, parentId: folder.parent_id };
}

export function fileDto(file: ProjectFile): FileDto {
  return {
    id: file.id,
    folderId: file.folder_id,
    name: file.name,
    size: Number(file.size),
    mime: file.mime,
    thumbnail: miniatureOf(file.mime, file.has_thumbnail) !== null,
    preview: needsPreview(file.mime) && file.has_thumbnail,
    width: file.width,
    height: file.height,
    createdAt: file.created_at.toISOString(),
  };
}

export function milestoneDto(milestone: ProjectMilestone): MilestoneDto {
  return {
    id: milestone.id,
    stage: milestone.stage,
    title: milestone.title,
    due: day(milestone.due_on),
    doneOn: day(milestone.done_on),
    position: milestone.position,
  };
}

export function entryDto(entry: EntryRow): EntryDto {
  return {
    id: entry.id,
    kind: entry.kind,
    day: dayOf(entry.day),
    // A milestone or a release is named as it is called now, whatever it was called when it was logged.
    text: entry.milestone?.title ?? entry.release?.name ?? entry.text,
    stage: entry.stage,
    solved: entry.solved,
    files: entry.files.map(attached => fileDto(attached.file)),
    createdAt: entry.created_at.toISOString(),
  };
}

export function partDto(part: ProjectPart): PartDto {
  return {
    id: part.id,
    name: part.name,
    reference: part.reference,
    footprint: part.footprint,
    quantity: part.quantity,
    unitPrice: Number(part.unit_price.toString()),
    supplier: part.supplier,
    partNumber: part.part_number,
    manufacturer: part.manufacturer,
    mpn: part.mpn,
    url: part.url,
    notes: part.notes,
    status: part.status,
    position: part.position,
  };
}

function releaseDto(release: ReleaseRow): ReleaseDto {
  return {
    id: release.id,
    name: release.name,
    kind: release.kind,
    releasedOn: day(release.released_on),
    plannedOn: day(release.planned_on),
    notes: release.notes,
    files: release.files.map(attached => fileDto(attached.file)).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export function linkDto(link: ProjectLink): LinkDto {
  return { id: link.id, label: link.label, url: link.url };
}

export function refDto(project: RefRow): ProjectRef {
  return { id: project.id, name: project.name, kinds: project.kinds, cover: project.cover ? fileDto(project.cover) : null };
}

export function summaryDto(project: SummaryRow | DetailRow): ProjectSummary {
  const next = project.milestones.find(milestone => milestone.done_on === null);
  const released = 'entries' in project
    ? project.releases.filter(release => release.released_on !== null).sort((a, b) => a.released_on!.getTime() - b.released_on!.getTime())
    : project.releases;
  return {
    id: project.id,
    name: project.name,
    summary: project.summary,
    kinds: project.kinds,
    stage: project.stage,
    stages: {
      IDEA: day(project.idea_on),
      DESIGN: day(project.design_on),
      BUILD: day(project.build_on),
      TEST: day(project.test_on),
      DONE: day(project.done_on),
    },
    hold: project.hold_since ? { since: dayOf(project.hold_since), reason: project.hold_reason ?? '' } : null,
    target: day(project.target_on),
    tags: project.tags,
    cover: project.cover ? fileDto(project.cover) : null,
    pinned: project.pinned,
    progress: {
      total: project.milestones.length,
      done: project.milestones.filter(milestone => milestone.done_on !== null).length,
      next: next ? { title: next.title, due: day(next.due_on) } : null,
    },
    released: released.map(release => ({ name: release.name, day: dayOf(release.released_on!) })),
    activityAt: project.activity_at.toISOString(),
    archivedAt: project.archived_at?.toISOString() ?? null,
    deletedAt: project.deleted_at?.toISOString() ?? null,
  };
}

/** Releases as the page lists them: what is planned first, the soonest on top, then what is out, the newest on top. */
function releaseOrder(a: ReleaseDto, b: ReleaseDto): number {
  const planned = (release: ReleaseDto) => release.releasedOn === null;
  if (planned(a) !== planned(b)) return planned(a) ? -1 : 1;
  if (planned(a)) return (a.plannedOn ?? '9999').localeCompare(b.plannedOn ?? '9999') || a.id - b.id;
  return b.releasedOn!.localeCompare(a.releasedOn!) || b.id - a.id;
}

export function detailDto(project: DetailRow): ProjectDetail {
  return {
    ...summaryDto(project),
    about: project.about,
    budget: project.budget === null ? null : Number(project.budget.toString()),
    milestones: project.milestones.map(milestoneDto),
    entries: project.entries.map(entryDto),
    parts: project.parts.map(partDto),
    partColumns: project.part_columns.filter(isPartColumn),
    files: project.files.map(fileDto),
    folders: project.folders.map(folderDto),
    releases: project.releases.map(releaseDto).sort(releaseOrder),
    links: project.links.map(linkDto),
    hasArticle: project.article !== null,
  };
}
