'use client';

import { ArrowDown, ArrowUp, ExternalLink, MoreHorizontal, Package, Pencil, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

import { ActionMenu, Badge, type BadgeTone } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useFormat } from '@/modules/projects/components/bits';
import { useWidthInRem } from '@/modules/projects/components/use-width-in-rem';
import type { PartInput } from '@/modules/projects/lib/api';
import { PART_STATUSES, type PartDto, type PartStatus } from '@/modules/projects/lib/api-types';
import { amountText, lineTotal, parseAmount } from '@/modules/projects/lib/money';
import { COLUMN_WIDTHS, fitColumns, isTextColumn, leastWidth, type PartColumn, type PartSort } from '@/modules/projects/lib/part-columns';
import { LIMITS } from '@/modules/projects/lib/validate';

export const STATUS_TONES: Record<PartStatus, BadgeTone> = { TO_ORDER: 'danger', ORDERED: 'accent', IN_STOCK: 'success' };

const NUMERIC = new Set<PartColumn>(['quantity', 'unitPrice', 'total']);

/** The padding at the sides of the table's frame, in rem, which its rows don't have to themselves. */
const FRAME_PADDING = 0.5;

/** The longest text a column takes. */
const MAX_LENGTH: Partial<Record<PartColumn, number>> = {
  reference: LIMITS.reference,
  name: LIMITS.partName,
  footprint: LIMITS.footprint,
  partNumber: LIMITS.partNumber,
  manufacturer: LIMITS.manufacturer,
  mpn: LIMITS.mpn,
  supplier: LIMITS.supplier,
  notes: LIMITS.partNotes,
};

/** The columns typed into where they stand. A total is worked out, and a status is picked from its own menu. */
const typed = (column: PartColumn): boolean => column !== 'total' && column !== 'status';

/** What a cell holds as its field starts: the text as it was typed, with no currency sign. */
function fieldText(part: PartDto, column: PartColumn): string {
  if (column === 'quantity') return String(part.quantity);
  if (column === 'unitPrice') return part.unitPrice > 0 ? amountText(part.unitPrice) : '';
  return isTextColumn(column) ? part[column] : '';
}

/** What typing in a cell changes, or null when it can't be taken: a part with no name, a quantity that is no whole number, a price that is no amount. */
function changeFor(column: PartColumn, text: string): PartInput | null {
  const value = text.trim();
  if (column === 'name') return value === '' ? null : { name: value };
  if (column === 'quantity') return /^\d{1,7}$/.test(value) ? { quantity: Number(value) } : null;
  if (column === 'unitPrice') {
    const amount = value === '' ? 0 : parseAmount(value);
    return amount === null ? null : { unitPrice: amount };
  }
  return isTextColumn(column) ? { [column]: value } : null;
}

export interface PartsTableProps {
  /** The parts to show, in the order to show them. */
  parts: PartDto[];
  columns: PartColumn[];
  sort: PartSort | null;
  onSort(column: PartColumn): void;
  selected: ReadonlySet<number>;
  onSelect(selected: Set<number>): void;
  /** Saves a change to one part. Resolves to whether it worked. */
  onChange(part: PartDto, changes: PartInput): Promise<boolean>;
  onEdit(part: PartDto): void;
  onDelete(part: PartDto): void;
}

/**
 * A project's parts as a table: the columns its project chose, each sorted by a
 * click on its heading, a box on every row to change many at once, and cells
 * typed into where they stand. The columns that don't fit the width go on a
 * second line under each part, each with its name, so the table never scrolls
 * sideways to show them. On a phone each part is two lines, opened to change it.
 */
export function PartsTable({ parts, columns, sort, onSort, selected, onSelect, onChange, onEdit, onDelete }: PartsTableProps) {
  const t = useTranslations('projects.parts');
  const format = useFormat();
  const [frame, width] = useWidthInRem<HTMLDivElement>();
  const [editing, setEditing] = useState<{ id: number; column: PartColumn } | null>(null);
  const [invalid, setInvalid] = useState(false);
  // What was typed, shown until the server has answered with it.
  const [pending, setPending] = useState<Record<string, string>>({});
  const anchor = useRef<number | null>(null);
  const leaving = useRef(false);

  // Until the frame has a width, and while it is hidden on a phone, every column stays in the row.
  const { row, under } = width ? fitColumns(columns, width - FRAME_PADDING) : { row: columns, under: [] };
  const template = `1.5rem ${row.map(column => (COLUMN_WIDTHS[column].share > 0 ? `minmax(${COLUMN_WIDTHS[column].min}rem, ${COLUMN_WIDTHS[column].share}fr)` : `${COLUMN_WIDTHS[column].min}rem`)).join(' ')} 2rem`;
  // Tab goes through a part's row first, then through what is under it.
  const editable = [...row, ...under].filter(typed);

  const toggle = (id: number, event?: MouseEvent): void => {
    const next = new Set(selected);
    const from = anchor.current === null ? -1 : parts.findIndex(part => part.id === anchor.current);
    const to = parts.findIndex(part => part.id === id);
    if (event?.shiftKey && from !== -1 && to !== -1) {
      // A click with Shift takes every row from the last one clicked to this one.
      for (const part of parts.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(part.id);
    } else if (next.has(id)) next.delete(id);
    else next.add(id);
    anchor.current = id;
    onSelect(next);
  };

  const shownText = (part: PartDto, column: PartColumn): string => {
    const waiting = pending[`${part.id}:${column}`];
    if (waiting !== undefined) return waiting;
    if (column === 'quantity') return String(part.quantity);
    if (column === 'unitPrice') return part.unitPrice > 0 ? format.unitPrice(part.unitPrice) : '';
    if (column === 'total') return part.unitPrice > 0 ? format.lineTotal(lineTotal(part)) : '';
    return isTextColumn(column) ? part[column] : '';
  };

  const isEditing = (part: PartDto, column: PartColumn): boolean => editing?.id === part.id && editing.column === column;

  const startEditing = (part: PartDto, column: PartColumn): void => {
    leaving.current = false;
    setInvalid(false);
    setEditing({ id: part.id, column });
  };

  /** Takes what a cell's field holds. False when it can't be taken, and the field stays open. */
  const commit = (part: PartDto, column: PartColumn, text: string): boolean => {
    const changes = changeFor(column, text);
    if (changes === null) {
      setInvalid(true);
      return false;
    }
    setInvalid(false);
    if (text.trim() === fieldText(part, column).trim()) return true;
    const key = `${part.id}:${column}`;
    const shown = column === 'unitPrice' && changes.unitPrice ? format.unitPrice(changes.unitPrice) : text.trim();
    setPending(current => ({ ...current, [key]: shown }));
    void onChange(part, changes).finally(() =>
      setPending(current => {
        const rest = { ...current };
        delete rest[key];
        return rest;
      }),
    );
    return true;
  };

  const onFieldKey = (event: KeyboardEvent<HTMLInputElement>, part: PartDto, column: PartColumn): void => {
    if (event.key === 'Escape') {
      leaving.current = true;
      setInvalid(false);
      setEditing(null);
      return;
    }
    if (event.key !== 'Enter' && event.key !== 'Tab') return;
    event.preventDefault();
    if (!commit(part, column, event.currentTarget.value)) return;
    leaving.current = true;
    const at = parts.findIndex(other => other.id === part.id);
    const place = editable.indexOf(column);
    if (event.key === 'Enter') {
      // Down the column, as a spreadsheet does.
      const next = parts[at + 1];
      setEditing(next ? { id: next.id, column } : null);
      return;
    }
    const step = event.shiftKey ? -1 : 1;
    const next = place + step;
    if (next >= 0 && next < editable.length) setEditing({ id: part.id, column: editable[next]! });
    else {
      const other = parts[at + step];
      setEditing(other ? { id: other.id, column: step > 0 ? editable[0]! : editable.at(-1)! } : null);
    }
  };

  const statusMenu = (part: PartDto) => (
    <ActionMenu
      label={t('changeStatus', { name: part.name })}
      triggerClassName="rounded-full hover:bg-transparent"
      actions={PART_STATUSES.filter(status => status !== part.status).map(status => ({
        label: t(`statuses.${status}`),
        icon: Package,
        onSelect: () => void onChange(part, { status }),
      }))}
    >
      <Badge tone={STATUS_TONES[part.status]}>{t(`statuses.${part.status}`)}</Badge>
    </ActionMenu>
  );

  const rowMenu = (part: PartDto) => (
    <ActionMenu
      label={t('actions', { name: part.name })}
      triggerClassName="size-8"
      actions={[
        { label: t('edit'), icon: Pencil, onSelect: () => onEdit(part) },
        { label: t('delete'), icon: Trash, danger: true, onSelect: () => onDelete(part) },
      ]}
    >
      <MoreHorizontal size={16} aria-hidden="true" />
    </ActionMenu>
  );

  const box = (part: PartDto) => (
    <input
      type="checkbox"
      checked={selected.has(part.id)}
      onChange={() => {}}
      onClick={event => toggle(part.id, event)}
      aria-label={t('selectPart', { name: part.name })}
      className="size-[18px] shrink-0 cursor-pointer rounded"
    />
  );

  const link = (part: PartDto) =>
    part.url ? (
      <a
        href={part.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('openLink', { name: part.name })}
        title={t('openLink', { name: part.name })}
        className="shrink-0 rounded-sm text-ink-faint transition-colors hover:text-accent focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <ExternalLink size={13} aria-hidden="true" />
      </a>
    ) : null;

  /** The field a cell turns into while it is typed in. */
  const field = (part: PartDto, column: PartColumn, className: string) => (
    <input
      autoFocus
      defaultValue={fieldText(part, column)}
      maxLength={MAX_LENGTH[column]}
      inputMode={column === 'quantity' ? 'numeric' : column === 'unitPrice' ? 'decimal' : undefined}
      spellCheck={column === 'name' || column === 'notes'}
      aria-label={t('editCell', { column: t(`columns.${column}`), name: part.name })}
      aria-invalid={invalid || undefined}
      onFocus={event => {
        // A field that opens starts clean, whether or not the one before it said it was leaving.
        leaving.current = false;
        event.currentTarget.select();
      }}
      onKeyDown={event => onFieldKey(event, part, column)}
      onBlur={event => {
        // Enter, Tab and Escape have already dealt with it.
        if (leaving.current) {
          leaving.current = false;
          return;
        }
        commit(part, column, event.currentTarget.value);
        setInvalid(false);
        setEditing(current => (current?.id === part.id && current.column === column ? null : current));
      }}
      className={cn('min-w-0 rounded-md border bg-surface px-1.5 text-ink outline-hidden', invalid ? 'border-danger ring-2 ring-danger/20' : 'border-accent ring-2 ring-accent/20', className)}
    />
  );

  const cell = (part: PartDto, column: PartColumn) => {
    if (column === 'status') return statusMenu(part);
    const numeric = NUMERIC.has(column);
    const text = shownText(part, column);
    if (column === 'total') {
      return <span className="block truncate px-1.5 text-right text-ink tabular-nums">{text}</span>;
    }
    if (isEditing(part, column)) return field(part, column, cn('h-8 w-full text-sm', numeric && 'text-right tabular-nums'));
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => startEditing(part, column)}
          title={text}
          aria-label={t('editCell', { column: t(`columns.${column}`), name: part.name })}
          className={cn(
            'h-8 min-w-0 flex-1 cursor-text truncate rounded-md px-1.5 transition-colors hover:bg-raised focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/40',
            numeric ? 'text-right tabular-nums' : 'text-left',
            column === 'name' ? 'font-semibold text-ink' : column === 'quantity' ? 'text-ink' : 'text-ink-muted',
          )}
        >
          {text}
        </button>
        {column === 'name' ? link(part) : null}
      </span>
    );
  };

  /** What a part has in the columns that didn't fit its row: each under it with its name, typed into like a cell. */
  const below = (part: PartDto) => {
    const fields = under.filter(column => shownText(part, column) !== '' || isEditing(part, column));
    if (fields.length === 0) return null;
    return (
      <span role="cell" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 pb-1 text-[12.5px] leading-[18px]" style={{ gridColumn: '2 / -2' }}>
        {fields.map(column => {
          const name = <span className="shrink-0 font-medium text-ink-faint">{t(`columns.${column}`)}</span>;
          if (isEditing(part, column)) {
            return (
              <span key={column} className="flex min-w-0 items-center gap-1.5 px-1.5">
                {name}
                {field(part, column, 'h-7 w-56 max-w-full text-[13px]')}
              </span>
            );
          }
          if (!typed(column)) {
            return (
              <span key={column} className="flex min-w-0 items-baseline gap-1.5 px-1.5 py-0.5">
                {name}
                <span className="text-ink-muted tabular-nums">{shownText(part, column)}</span>
              </span>
            );
          }
          return (
            <button
              key={column}
              type="button"
              onClick={() => startEditing(part, column)}
              aria-label={t('editCell', { column: t(`columns.${column}`), name: part.name })}
              className="flex max-w-full min-w-0 cursor-text items-baseline gap-1.5 rounded-md px-1.5 py-0.5 text-left transition-colors hover:bg-raised focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {name}
              <span className={cn('min-w-0 text-ink-muted [overflow-wrap:anywhere]', NUMERIC.has(column) && 'tabular-nums')}>{shownText(part, column)}</span>
            </button>
          );
        })}
      </span>
    );
  };

  const all = parts.length > 0 && parts.every(part => selected.has(part.id));
  const some = parts.some(part => selected.has(part.id));

  return (
    <>
      {/* A wide screen: the table. */}
      <div ref={frame} className="themed-scroll -mx-1 hidden overflow-x-auto px-1 pb-1 sm:block">
        <div role="table" aria-label={t('stats.parts')} className="text-sm" style={{ minWidth: `${leastWidth(row)}rem` }}>
          <div role="row" className="grid items-center gap-x-2 px-2 pb-1.5 text-xs font-semibold text-ink-muted" style={{ gridTemplateColumns: template }}>
            <span role="columnheader" className="flex">
              <input
                type="checkbox"
                aria-label={t('selectAll')}
                checked={all}
                ref={element => {
                  if (element) element.indeterminate = some && !all;
                }}
                onChange={() => onSelect(all ? new Set() : new Set(parts.map(part => part.id)))}
                className="size-[18px] cursor-pointer rounded"
              />
            </span>
            {row.map(column => {
              const active = sort?.column === column;
              return (
                <span key={column} role="columnheader" aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : undefined} className={cn('flex min-w-0', NUMERIC.has(column) && 'justify-end')}>
                  <button
                    type="button"
                    onClick={() => onSort(column)}
                    aria-label={t('sortBy', { column: t(`columns.${column}`) })}
                    className={cn('flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:text-ink', active && 'text-ink')}
                  >
                    <span className="truncate">{t(`columns.${column}`)}</span>
                    {active ? sort.descending ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" /> : null}
                  </button>
                </span>
              );
            })}
            <span role="columnheader" className="sr-only">
              {t('columns.actions')}
            </span>
          </div>
          <div role="rowgroup" className="space-y-0.5">
            {parts.map(part => (
              <div
                key={part.id}
                role="row"
                aria-selected={selected.has(part.id)}
                className={cn('grid min-h-11 items-center gap-x-2 rounded-xl px-2 py-1 transition-colors', selected.has(part.id) ? 'bg-accent-soft' : 'hover:bg-muted')}
                style={{ gridTemplateColumns: template }}
              >
                <span role="cell" className="flex">
                  {box(part)}
                </span>
                {row.map(column => (
                  <span key={column} role="cell" className="min-w-0">
                    {cell(part, column)}
                  </span>
                ))}
                <span role="cell" className="flex justify-end">
                  {rowMenu(part)}
                </span>
                {below(part)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* A phone: each part in two lines. */}
      <ul className="space-y-0.5 text-sm sm:hidden">
        {parts.map(part => {
          const details = [part.reference, part.footprint, part.partNumber].filter(Boolean).join(' · ');
          return (
            <li key={part.id} className={cn('flex min-h-14 items-center gap-2.5 rounded-xl py-1.5 pr-1 pl-2.5 transition-colors', selected.has(part.id) && 'bg-accent-soft')}>
              {box(part)}
              <button type="button" onClick={() => onEdit(part)} className="min-w-0 flex-1 rounded-md text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/40">
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate font-semibold text-ink">{part.name}</span>
                  <span className="shrink-0 text-xs text-ink-muted tabular-nums">× {part.quantity}</span>
                </span>
                {details ? <span className="block truncate text-xs text-ink-muted">{details}</span> : null}
              </button>
              {statusMenu(part)}
              {rowMenu(part)}
            </li>
          );
        })}
      </ul>
    </>
  );
}
