import { requiredText } from '@/lib/validate';
import type { Kind, PartStatus, Stage, WrittenKind } from '@/modules/projects/lib/api-types';
import { cleanColumns } from '@/modules/projects/lib/part-columns';
import {
  INVALID,
  LIMITS,
  isKind,
  isPartStatus,
  isStage,
  isWrittenKind,
  optionalDay,
  optionalLine,
  optionalText,
  parseKinds,
  parseMoney,
  parseQuantity,
  parseTags,
  parseUrl,
  type Invalid,
} from '@/modules/projects/lib/validate';

/**
 * What a request may change, read from its body: only the fields it sends, by
 * the names of their columns. INVALID when one of them can't be used, and
 * MISSING when the one thing it must have isn't there.
 */
export const MISSING = Symbol('missing');
export type Missing = typeof MISSING;

type Body = Record<string, unknown>;

export interface ProjectChanges {
  name?: string;
  summary?: string;
  about?: string;
  kinds?: Kind[];
  target_on?: Date | null;
  budget?: number | null;
  tags?: string[];
  pinned?: boolean;
  archived_at?: Date | null;
  part_columns?: string[];
}

export function readProject(body: Body): ProjectChanges | Invalid | Missing {
  const changes: ProjectChanges = {};
  if (body.name !== undefined) {
    const name = requiredText(body.name, LIMITS.name);
    if (!name) return MISSING;
    changes.name = name;
  }
  const summary = optionalLine(body.summary, LIMITS.summary);
  const about = optionalText(body.about, LIMITS.about);
  const target = optionalDay(body.target);
  if (summary === INVALID || about === INVALID || target === INVALID) return INVALID;
  if (summary !== undefined) changes.summary = summary;
  if (about !== undefined) changes.about = about;
  if (target !== undefined) changes.target_on = target;
  if (body.kinds !== undefined) {
    const kinds = parseKinds(body.kinds);
    if (kinds === INVALID) return INVALID;
    changes.kinds = kinds;
  }
  if (body.budget !== undefined) {
    const budget = body.budget === null ? null : parseMoney(body.budget, 2);
    if (budget === INVALID) return INVALID;
    changes.budget = budget;
  }
  if (body.tags !== undefined) {
    const tags = parseTags(body.tags);
    if (tags === INVALID) return INVALID;
    changes.tags = tags;
  }
  if (body.pinned !== undefined) {
    if (typeof body.pinned !== 'boolean') return INVALID;
    changes.pinned = body.pinned;
  }
  if (body.archived !== undefined) {
    if (typeof body.archived !== 'boolean') return INVALID;
    changes.archived_at = body.archived ? new Date() : null;
  }
  if (body.partColumns !== undefined) {
    const columns = cleanColumns(body.partColumns);
    if (columns === null) return INVALID;
    changes.part_columns = columns;
  }
  return changes;
}

export interface MilestoneChanges {
  title?: string;
  stage?: Stage;
  due_on?: Date | null;
}

export function readMilestone(body: Body): MilestoneChanges | Invalid | Missing {
  const changes: MilestoneChanges = {};
  if (body.title !== undefined) {
    const title = requiredText(body.title, LIMITS.milestone);
    if (!title) return MISSING;
    changes.title = title;
  }
  if (body.stage !== undefined) {
    // An idea has nothing to reach yet: milestones start with the design.
    if (!isStage(body.stage) || body.stage === 'IDEA') return INVALID;
    changes.stage = body.stage;
  }
  const due = optionalDay(body.due);
  if (due === INVALID) return INVALID;
  if (due !== undefined) changes.due_on = due;
  return changes;
}

export interface EntryChanges {
  kind?: WrittenKind;
  text?: string;
  day?: Date;
  solved?: boolean;
}

export function readEntry(body: Body): EntryChanges | Invalid {
  const changes: EntryChanges = {};
  if (body.kind !== undefined) {
    if (!isWrittenKind(body.kind)) return INVALID;
    changes.kind = body.kind;
  }
  const text = optionalText(body.text, LIMITS.entry);
  if (text === INVALID) return INVALID;
  if (text !== undefined) changes.text = text.trim();
  if (body.day !== undefined) {
    const day = optionalDay(body.day);
    if (day === INVALID || day === null || day === undefined) return INVALID;
    changes.day = day;
  }
  if (body.solved !== undefined) {
    if (typeof body.solved !== 'boolean') return INVALID;
    changes.solved = body.solved;
  }
  return changes;
}

export interface PartChanges {
  name?: string;
  reference?: string;
  footprint?: string;
  quantity?: number;
  unit_price?: number;
  supplier?: string;
  part_number?: string;
  manufacturer?: string;
  mpn?: string;
  url?: string | null;
  notes?: string;
  status?: PartStatus;
}

export function readPart(body: Body): PartChanges | Invalid | Missing {
  const changes: PartChanges = {};
  if (body.name !== undefined) {
    const name = requiredText(body.name, LIMITS.partName);
    if (!name) return MISSING;
    changes.name = name;
  }
  const lines = {
    reference: optionalLine(body.reference, LIMITS.reference),
    footprint: optionalLine(body.footprint, LIMITS.footprint),
    supplier: optionalLine(body.supplier, LIMITS.supplier),
    part_number: optionalLine(body.partNumber, LIMITS.partNumber),
    manufacturer: optionalLine(body.manufacturer, LIMITS.manufacturer),
    mpn: optionalLine(body.mpn, LIMITS.mpn),
    notes: optionalLine(body.notes, LIMITS.partNotes),
  };
  for (const [column, line] of Object.entries(lines) as Array<[keyof typeof lines, string | undefined | Invalid]>) {
    if (line === INVALID) return INVALID;
    if (line !== undefined) changes[column] = line;
  }
  if (body.quantity !== undefined) {
    const quantity = parseQuantity(body.quantity);
    if (quantity === INVALID) return INVALID;
    changes.quantity = quantity;
  }
  if (body.unitPrice !== undefined) {
    const price = parseMoney(body.unitPrice, 4);
    if (price === INVALID) return INVALID;
    changes.unit_price = price;
  }
  if (body.url !== undefined) {
    const url = parseUrl(body.url);
    if (url === INVALID) return INVALID;
    changes.url = url;
  }
  if (body.status !== undefined) {
    if (!isPartStatus(body.status)) return INVALID;
    changes.status = body.status;
  }
  return changes;
}

export interface ReleaseChanges {
  name?: string;
  kind?: Kind;
  released_on?: Date | null;
  planned_on?: Date | null;
  notes?: string;
}

export function readRelease(body: Body): ReleaseChanges | Invalid | Missing {
  const changes: ReleaseChanges = {};
  if (body.name !== undefined) {
    const name = requiredText(body.name, LIMITS.release);
    if (!name) return MISSING;
    changes.name = name;
  }
  if (body.kind !== undefined) {
    if (!isKind(body.kind)) return INVALID;
    changes.kind = body.kind;
  }
  const released = optionalDay(body.releasedOn);
  const planned = optionalDay(body.plannedOn);
  const notes = optionalText(body.notes, LIMITS.notes);
  if (released === INVALID || planned === INVALID || notes === INVALID) return INVALID;
  if (released !== undefined) changes.released_on = released;
  if (planned !== undefined) changes.planned_on = planned;
  if (notes !== undefined) changes.notes = notes.trim();
  return changes;
}

export interface LinkChanges {
  label?: string;
  url?: string;
}

export function readLink(body: Body): LinkChanges | Invalid | Missing {
  const changes: LinkChanges = {};
  if (body.label !== undefined) {
    const label = requiredText(body.label, LIMITS.label);
    if (!label) return MISSING;
    changes.label = label;
  }
  if (body.url !== undefined) {
    const url = parseUrl(body.url, { internal: true });
    if (url === INVALID) return INVALID;
    if (url === null) return MISSING;
    changes.url = url;
  }
  return changes;
}

/** The ids a request names, each once: a project's files or its parts. INVALID when one is no id or there are more than `max`. */
export function readIds(value: unknown, max: number): number[] | Invalid {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > max) return INVALID;
  const ids = [...new Set(value)];
  return ids.every((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0) ? ids : INVALID;
}
