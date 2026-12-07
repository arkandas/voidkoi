/** The JSON Projects' API speaks. Shared by its route handlers and its pages. */

export const STAGES = ['IDEA', 'DESIGN', 'BUILD', 'TEST', 'DONE'] as const;
export type Stage = (typeof STAGES)[number];

export const KINDS = ['HARDWARE', 'FIRMWARE', 'SOFTWARE'] as const;
export type Kind = (typeof KINDS)[number];

/** What a person writes in the log. The app writes the other kinds itself. */
export const WRITTEN_KINDS = ['NOTE', 'DECISION', 'PROBLEM'] as const;
export type WrittenKind = (typeof WRITTEN_KINDS)[number];
export type EntryKind = WrittenKind | 'STAGE' | 'RELEASE' | 'MILESTONE' | 'HOLD' | 'RESUME';

export const PART_STATUSES = ['TO_ORDER', 'ORDERED', 'IN_STOCK'] as const;
export type PartStatus = (typeof PART_STATUSES)[number];

/** A day, "2026-12-05". */
export type Day = string;

/** The day a project entered each stage, null for one it has not reached. */
export type StageDays = Record<Stage, Day | null>;

/** A folder for a project's files. */
export interface FolderDto {
  id: number;
  name: string;
  /** The folder it is in. Null at the top of the project's files. */
  parentId: number | null;
}

export interface FileDto {
  id: number;
  /** The folder it is in. Null at the top of the project's files. */
  folderId: number | null;
  name: string;
  size: number;
  mime: string | null;
  /** Whether it has a small picture of itself, at `urls.thumb`. */
  thumbnail: boolean;
  /** Whether the page shows a copy of it, at `urls.preview`: a photo no browser shows as it is, like one from an iPhone. */
  preview: boolean;
  width: number | null;
  height: number | null;
  createdAt: string;
}

export interface MilestoneDto {
  id: number;
  stage: Stage;
  title: string;
  due: Day | null;
  /** The day it was reached, null while it is open. */
  doneOn: Day | null;
  position: number;
}

export interface EntryDto {
  id: number;
  kind: EntryKind;
  day: Day;
  /** What was written. For a milestone or a release, its name. For a pause, the reason. */
  text: string;
  /** For a change of stage: the stage it moved to. */
  stage: Stage | null;
  solved: boolean;
  files: FileDto[];
  createdAt: string;
}

export interface PartDto {
  id: number;
  /** What it is, or a component's value. */
  name: string;
  /** Where it sits on the board: "R1, R5". */
  reference: string;
  footprint: string;
  quantity: number;
  /** The price of one, in the account's currency. */
  unitPrice: number;
  supplier: string;
  /** The supplier's own number for it. */
  partNumber: string;
  manufacturer: string;
  /** The manufacturer's number for it. */
  mpn: string;
  url: string | null;
  notes: string;
  status: PartStatus;
  position: number;
}

export interface ReleaseDto {
  id: number;
  name: string;
  kind: Kind;
  /** Null while it is only planned. */
  releasedOn: Day | null;
  plannedOn: Day | null;
  notes: string;
  files: FileDto[];
}

export interface LinkDto {
  id: number;
  label: string;
  url: string;
}

/** A project as the tracker shows it. */
export interface ProjectSummary {
  id: number;
  name: string;
  summary: string;
  kinds: Kind[];
  stage: Stage;
  stages: StageDays;
  hold: { since: Day; reason: string } | null;
  target: Day | null;
  tags: string[];
  cover: FileDto | null;
  pinned: boolean;
  progress: { total: number; done: number; next: { title: string; due: Day | null } | null };
  /** What it has released, oldest first. */
  released: Array<{ name: string; day: Day }>;
  activityAt: string;
  archivedAt: string | null;
  deletedAt: string | null;
}

/** A project with everything in it but its article. */
export interface ProjectDetail extends ProjectSummary {
  about: string;
  budget: number | null;
  milestones: MilestoneDto[];
  entries: EntryDto[];
  parts: PartDto[];
  /** The columns its parts list shows, in order. Empty: the ones its parts have something in. */
  partColumns: string[];
  /** Every file of the project, whichever folder it is in. */
  files: FileDto[];
  folders: FolderDto[];
  releases: ReleaseDto[];
  links: LinkDto[];
  hasArticle: boolean;
}

export interface ArticleDto {
  title: string;
  content: string;
  updatedAt: string | null;
}

/** A project named beside something of its own in a list across projects. */
export interface ProjectRef {
  id: number;
  name: string;
  kinds: Kind[];
  cover: FileDto | null;
}

export interface ActivityItem {
  project: ProjectRef;
  entry: EntryDto;
}

export interface OrderItem {
  project: ProjectRef;
  part: PartDto;
}

/** What the sidebar shows wherever the app is open, and the currency every page prices parts in. */
export interface ProjectsNav {
  currency: string;
  /** The biggest file a project takes, in bytes. Null: any size. */
  maxUploadBytes: number | null;
  toOrder: number;
  pinned: ProjectRef[];
}

export interface ProjectsSettingsDto {
  currency: string;
}

/** What an administrator sets for every account's projects. */
export interface ProjectsAdminSettingsDto {
  /** The biggest file a project takes, in bytes. Null: any size. */
  maxUploadBytes: number | null;
}
