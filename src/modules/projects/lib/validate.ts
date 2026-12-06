import { requiredText } from '@/lib/validate';
import { KINDS, PART_STATUSES, STAGES, WRITTEN_KINDS, type Day, type Kind, type PartStatus, type Stage, type WrittenKind } from '@/modules/projects/lib/api-types';

export const LIMITS = {
  name: 120,
  summary: 300,
  about: 20_000,
  tag: 30,
  tags: 12,
  holdReason: 200,
  milestone: 200,
  entry: 20_000,
  /** Files on one log entry or one release. */
  attached: 30,
  partName: 200,
  /** A board can have a hundred of one part, each with its place. */
  reference: 2000,
  footprint: 160,
  partNumber: 80,
  manufacturer: 120,
  mpn: 120,
  partNotes: 500,
  supplier: 80,
  url: 500,
  /** Parts taken from one file. */
  imported: 500,
  release: 120,
  notes: 10_000,
  label: 120,
  articleTitle: 200,
  article: 500_000,
} as const;

/** One a route was sent and can't use. */
export const INVALID = Symbol('invalid');
export type Invalid = typeof INVALID;

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}

export function isKind(value: unknown): value is Kind {
  return typeof value === 'string' && (KINDS as readonly string[]).includes(value);
}

export function isWrittenKind(value: unknown): value is WrittenKind {
  return typeof value === 'string' && (WRITTEN_KINDS as readonly string[]).includes(value);
}

export function isPartStatus(value: unknown): value is PartStatus {
  return typeof value === 'string' && (PART_STATUSES as readonly string[]).includes(value);
}

/** A real day written "2026-12-05", in a year a project could have. */
export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value >= '1970-01-01' && value <= '2999-12-31';
}

/** The midnight UTC a day is stored as. */
export function toDate(day: Day): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function dayOf(date: Date): Day {
  return date.toISOString().slice(0, 10);
}

/** The day a request says something happened: the sender's own today, which the server can't know. Without one, the server's. */
export function dayFrom(value: unknown): Day | Invalid {
  if (value === undefined || value === null) return dayOf(new Date());
  return isDay(value) ? value : INVALID;
}

/** A day to set, null to clear it, undefined to leave it alone. */
export function optionalDay(value: unknown): Date | null | undefined | Invalid {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return isDay(value) ? toDate(value) : INVALID;
}

/** Text to set, or undefined to leave it alone. Null or blank is the empty text. */
export function optionalText(value: unknown, max: number): string | undefined | Invalid {
  if (value === undefined) return undefined;
  if (value === null) return '';
  if (typeof value !== 'string' || value.length > max) return INVALID;
  return value.trim() === '' ? '' : value;
}

/** One line of text, trimmed. */
export function optionalLine(value: unknown, max: number): string | undefined | Invalid {
  const text = optionalText(value, max);
  return typeof text === 'string' ? text.trim() : text;
}

/** At least one of hardware, firmware and software, each once, in their own order. */
export function parseKinds(value: unknown): Kind[] | Invalid {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isKind)) return INVALID;
  return KINDS.filter(kind => value.includes(kind));
}

/** Short labels, lower case, each once. */
export function parseTags(value: unknown): string[] | Invalid {
  if (!Array.isArray(value) || value.length > LIMITS.tags) return INVALID;
  const tags: string[] = [];
  for (const item of value) {
    const tag = requiredText(item, LIMITS.tag)?.toLowerCase().replace(/\s+/g, '-');
    if (!tag) return INVALID;
    if (!tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

/** An amount of money of zero or more, to `decimals` places. */
export function parseMoney(value: unknown, decimals: number): number | Invalid {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 99_999_999) return INVALID;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** A size limit as a request sends it: whole bytes above zero, or null for none. */
export function parseLimit(value: unknown): number | null | Invalid {
  if (value === null) return null;
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : INVALID;
}

export function parseQuantity(value: unknown): number | Invalid {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : INVALID;
}

/** A web address, or a path inside this suite like "/tasks/boards/3". Null clears it. */
export function parseUrl(value: unknown, { internal = false }: { internal?: boolean } = {}): string | null | Invalid {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return INVALID;
  const url = value.trim();
  if (url.length > LIMITS.url) return INVALID;
  if (internal && /^\/(?!\/)[^\s]*$/.test(url)) return url;
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : INVALID;
}
