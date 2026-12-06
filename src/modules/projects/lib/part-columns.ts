import { PART_STATUSES, type PartDto } from '@/modules/projects/lib/api-types';
import { lineTotal } from '@/modules/projects/lib/money';

/** The columns of a parts list. Kept free of React so it can be tested directly. */

/** Every column a parts list can show, in the order it shows them until a project sets its own. */
export const PART_COLUMNS = ['reference', 'name', 'footprint', 'quantity', 'partNumber', 'manufacturer', 'mpn', 'unitPrice', 'total', 'supplier', 'status', 'notes'] as const;
export type PartColumn = (typeof PART_COLUMNS)[number];

/** The columns that hold text someone typed. */
export const TEXT_COLUMNS = ['reference', 'name', 'footprint', 'partNumber', 'manufacturer', 'mpn', 'supplier', 'notes'] as const;
export type TextColumn = (typeof TEXT_COLUMNS)[number];

/** What a part has to have for its columns to be worked out. */
export type PartCells = Pick<PartDto, TextColumn | 'quantity' | 'unitPrice' | 'status'>;

export function isPartColumn(value: unknown): value is PartColumn {
  return typeof value === 'string' && (PART_COLUMNS as readonly string[]).includes(value);
}

export function isTextColumn(column: PartColumn): column is TextColumn {
  return (TEXT_COLUMNS as readonly string[]).includes(column);
}

/**
 * The columns a list shows before its project chooses: what a part is, how many
 * and where it stands, plus every column some part has something in. A list of
 * components from a board shows its designators and footprints, and a shopping
 * list its prices, with no setting up.
 */
export function columnsWithContent(parts: readonly PartCells[]): PartColumn[] {
  const priced = parts.some(part => part.unitPrice > 0);
  return PART_COLUMNS.filter(column => {
    if (column === 'name' || column === 'quantity' || column === 'status') return true;
    if (column === 'unitPrice' || column === 'total') return priced;
    return parts.some(part => part[column] !== '');
  });
}

/**
 * A project's own choice as it is kept: columns it knows, each once, with the
 * part's name always among them. An empty list goes back to the columns with
 * something in them. Null when it isn't a list of columns.
 */
export function cleanColumns(value: unknown): PartColumn[] | null {
  if (!Array.isArray(value) || !value.every(isPartColumn)) return null;
  const columns = [...new Set(value)];
  if (columns.length === 0 || columns.includes('name')) return columns;
  return ['name', ...columns];
}

/** The columns a list shows: its project's choice, or the ones with something in them. */
export function shownColumns(chosen: readonly string[], parts: readonly PartCells[]): PartColumn[] {
  const own = chosen.filter(isPartColumn);
  return own.length > 0 ? own : columnsWithContent(parts);
}

/**
 * How wide each column is: its least width in rem, and how it shares the room
 * left over. Fixed ones share none. Designators and footprints take the most,
 * since a board's component list has long ones.
 */
export const COLUMN_WIDTHS: Record<PartColumn, { min: number; share: number }> = {
  reference: { min: 7, share: 1.8 },
  name: { min: 9, share: 1.6 },
  footprint: { min: 6, share: 1.6 },
  quantity: { min: 3.75, share: 0 },
  partNumber: { min: 5.5, share: 0.8 },
  manufacturer: { min: 6, share: 1 },
  mpn: { min: 6, share: 1.1 },
  unitPrice: { min: 5.75, share: 0 },
  total: { min: 5.75, share: 0 },
  supplier: { min: 5, share: 0.7 },
  status: { min: 6.75, share: 0 },
  notes: { min: 8, share: 1.4 },
};

/** What a row has beside its columns, in rem: the box that selects it, its menu and its own padding. */
const ROW_EDGES = 1.5 + 2 + 1;

/** The gap between two cells of a row, in rem. */
const CELL_GAP = 0.5;

/** The least width a row with these columns takes, in rem. */
export function leastWidth(columns: readonly PartColumn[]): number {
  return columns.reduce((sum, column) => sum + COLUMN_WIDTHS[column].min, ROW_EDGES) + (columns.length + 1) * CELL_GAP;
}

/**
 * The columns that leave a row when it runs out of room, the least needed
 * first. What a part is, how many and where it stands never leave it.
 */
const LEAVES_FIRST: readonly PartColumn[] = ['notes', 'mpn', 'manufacturer', 'supplier', 'footprint', 'partNumber', 'unitPrice', 'total', 'reference'];

/**
 * A list's columns for a row of a given width in rem: the ones that fit in the
 * row, and the ones that go on a second line under each part, both in the
 * list's order. A narrow column that fits after a wider one left stays in the row.
 */
export function fitColumns(columns: readonly PartColumn[], available: number): { row: PartColumn[]; under: PartColumn[] } {
  let row = [...columns];
  for (const column of LEAVES_FIRST) {
    if (leastWidth(row) <= available) break;
    row = row.filter(other => other !== column);
  }
  for (const column of [...LEAVES_FIRST].reverse()) {
    if (!columns.includes(column) || row.includes(column)) continue;
    const again = columns.filter(other => other === column || row.includes(other));
    if (leastWidth(again) <= available) row = again;
  }
  return { row, under: columns.filter(column => !row.includes(column)) };
}

export interface PartSort {
  column: PartColumn;
  descending: boolean;
}

/** A click on a column's heading: its values upward, then downward, then the list's own order again. */
export function nextSort(current: PartSort | null, column: PartColumn): PartSort | null {
  if (current?.column !== column) return { column, descending: false };
  return current.descending ? null : { column, descending: true };
}

/** What a part has in a column that holds a number. Null for a column of text. */
function numberIn(part: PartCells, column: PartColumn): number | null {
  if (column === 'quantity') return part.quantity;
  if (column === 'unitPrice') return part.unitPrice;
  if (column === 'total') return lineTotal(part);
  if (column === 'status') return PART_STATUSES.indexOf(part.status);
  return null;
}

/**
 * The parts in the order of one column. Text sorts as a person reads it, so C2
 * comes before C10. Parts with nothing in the column come last either way, and
 * parts that tie keep the order they had.
 */
export function sortParts<T extends PartCells>(parts: readonly T[], sort: PartSort | null, locale: string): T[] {
  if (!sort) return [...parts];
  const { column, descending } = sort;
  const direction = descending ? -1 : 1;
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return parts
    .map((part, index) => ({ part, index }))
    .sort((a, b) => {
      const one = numberIn(a.part, column);
      const other = numberIn(b.part, column);
      if (one !== null && other !== null) return (one - other) * direction || a.index - b.index;
      const first = isTextColumn(column) ? a.part[column] : '';
      const second = isTextColumn(column) ? b.part[column] : '';
      if ((first === '') !== (second === '')) return first === '' ? 1 : -1;
      return collator.compare(first, second) * direction || a.index - b.index;
    })
    .map(({ part }) => part);
}
