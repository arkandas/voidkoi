'use client';

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type Announcements, type DragEndEvent, type Modifier, type UniqueIdentifier } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { Button, Modal } from '@/components/ui';
import { cn } from '@/lib/cn';
import { PART_COLUMNS, type PartColumn } from '@/modules/projects/lib/part-columns';

/** A dragged row moves up and down only. */
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

function Row({ column, name, on, locked, onToggle }: { column: PartColumn; name: string; on: boolean; locked: boolean; onToggle(): void }) {
  const t = useTranslations('projects.parts');
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: column });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex min-h-11 items-center gap-2 bg-card py-1 pr-3 pl-1', isDragging && 'relative z-10 shadow-lg ring-1 ring-line-strong')}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t('moveColumn', { column: name })}
        title={t('moveColumn', { column: name })}
        className="flex h-9 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-ink-faint transition-colors hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 active:cursor-grabbing"
      >
        <GripVertical size={16} aria-hidden="true" />
      </button>
      <span className={cn('min-w-0 flex-1 truncate text-sm font-medium', on ? 'text-ink' : 'text-ink-muted')}>{name}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={t('showColumn', { column: name })}
        disabled={locked}
        onClick={onToggle}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200',
          'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-60',
          on ? 'border-accent bg-accent' : 'border-line-strong bg-muted',
        )}
      >
        <span
          aria-hidden="true"
          className={cn('inline-block size-[18px] rounded-full shadow-sm transition-transform duration-200', on ? 'translate-x-[22px] bg-accent-ink' : 'translate-x-[2px] bg-raised dark:bg-ink-faint')}
        />
      </button>
    </li>
  );
}

interface ColumnsDialogProps {
  open: boolean;
  /** The columns the list shows now, in order. */
  shown: PartColumn[];
  /** Whether the project chose them itself. Otherwise they are the ones its parts have something in. */
  chosen: boolean;
  onClose(): void;
  /** Saves the choice. An empty list goes back to the columns with something in them. */
  onSave(columns: PartColumn[]): Promise<boolean>;
}

/** Which columns the parts list shows, and in what order: a switch on each, and a handle to drag it by. */
export function ColumnsDialog({ open, shown, chosen, onClose, onSave }: ColumnsDialogProps) {
  const t = useTranslations('projects.parts');
  const tCommon = useTranslations('common');
  const [rows, setRows] = useState<PartColumn[]>([...PART_COLUMNS]);
  const [on, setOn] = useState<ReadonlySet<PartColumn>>(new Set());
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      // The ones shown first, in their order, then the rest.
      setRows([...shown, ...PART_COLUMNS.filter(column => !shown.includes(column))]);
      setOn(new Set(shown));
    }
  }

  const accessibility = useMemo(() => {
    const name = (id: UniqueIdentifier) => t(`columns.${id as PartColumn}`);
    const place = (id: UniqueIdentifier) => ({ position: rows.indexOf(id as PartColumn) + 1, total: rows.length });
    const announcements: Announcements = {
      onDragStart: ({ active }) => t('columnsDrag.pickedUp', { column: name(active.id) }),
      onDragOver: ({ active, over }) => (over ? t('columnsDrag.moved', { column: name(active.id), ...place(over.id) }) : undefined),
      onDragEnd: ({ active, over }) =>
        over ? t('columnsDrag.dropped', { column: name(active.id), ...place(over.id) }) : t('columnsDrag.canceled', { column: name(active.id) }),
      onDragCancel: ({ active }) => t('columnsDrag.canceled', { column: name(active.id) }),
    };
    return { announcements, screenReaderInstructions: { draggable: t('columnsDrag.instructions') } };
  }, [t, rows]);

  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    const from = rows.indexOf(active.id as PartColumn);
    const to = over ? rows.indexOf(over.id as PartColumn) : -1;
    if (from !== -1 && to !== -1 && from !== to) setRows(arrayMove(rows, from, to));
  };

  const save = async (columns: PartColumn[]): Promise<void> => {
    setSaving(true);
    const saved = await onSave(columns);
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal open={open} label={t('columnsButton')} title={t('columnsButton')} onClose={onClose} dismissible={!saving}>
      <DndContext id="part-columns" sensors={sensors} collisionDetection={closestCenter} modifiers={[vertical]} accessibility={accessibility} onDragEnd={onDragEnd}>
        <SortableContext items={rows} strategy={verticalListSortingStrategy}>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
            {rows.map(column => (
              <Row
                key={column}
                column={column}
                name={t(`columns.${column}`)}
                on={on.has(column)}
                // A part always shows what it is.
                locked={column === 'name' || saving}
                onToggle={() =>
                  setOn(current => {
                    const next = new Set(current);
                    if (next.has(column)) next.delete(column);
                    else next.add(column);
                    return next;
                  })
                }
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <Button variant="ghost" onClick={() => void save([])} disabled={saving || !chosen} className="w-full sm:mr-auto sm:w-auto">
          {t('columnsAuto')}
        </Button>
        <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
          {tCommon('cancel')}
        </Button>
        <Button onClick={() => void save(rows.filter(column => on.has(column)))} disabled={saving} className="w-full sm:w-auto">
          {tCommon('save')}
        </Button>
      </div>
    </Modal>
  );
}
