'use client';

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';

import { AppIcon } from '@/components/brand/mark';
import { cn } from '@/lib/cn';
import { APPS, appInfo, cleanAppKeys, enabledApps, offKey, uses, type AppId, type AppInfo } from '@/modules/registry';

/** On: the app with every part of it. Off: none of it. */
function setApp(keys: string[], app: AppInfo, on: boolean): string[] {
  const own = new Set([app.id as string, ...app.subApps.map(sub => offKey(app.id, sub.id))]);
  const rest = keys.filter(key => !own.has(key));
  return on ? [...rest, app.id] : rest;
}

function setSubApp(keys: string[], app: AppInfo, sub: string, on: boolean): string[] {
  const key = offKey(app.id, sub);
  return on ? keys.filter(other => other !== key) : [...keys, key];
}

/** The rows: the apps in use as the account orders them, then the others as the suite does. */
function rowsOf(keys: readonly string[]): AppId[] {
  const inUse = enabledApps(keys).map(app => app.id);
  return [...inUse, ...APPS.map(app => app.id).filter(id => !inUse.includes(id))];
}

/** The keys with their apps in the order of the rows, which is the order the rail takes. */
function arrange(keys: readonly string[], rows: readonly AppId[]): string[] {
  return cleanAppKeys([...rows.filter(id => keys.includes(id)), ...keys]);
}

/** A dragged row moves up and down only. */
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface RowProps {
  app: AppInfo;
  value: string[];
  disabled: boolean;
  onChange(keys: string[]): void;
}

/** An app's name with its switch and, while it is on, its parts to keep or leave out. */
function AppRow({ app, value, disabled, onChange }: RowProps) {
  const t = useTranslations();
  const on = value.includes(app.id);
  const subsOn = app.subApps.filter(sub => uses(value, app.id, sub.id));
  const switchId = `app-${app.id}`;

  return (
    <>
      <AppIcon app={app.id} size={40} className="self-start rounded-[10px]" />
      <div className="min-w-0 flex-1">
        <div className="flex min-h-10 items-center justify-between gap-4">
          <label htmlFor={switchId} className={cn('min-w-0', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
            <span className="block text-[15px] font-semibold text-ink">{t(`${app.id}.app.name`)}</span>
          </label>
          <button
            id={switchId}
            type="button"
            role="switch"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(setApp(value, app, !on))}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200',
              'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-60',
              on ? 'border-accent bg-accent' : 'border-line-strong bg-muted',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-block size-[18px] rounded-full bg-white shadow-sm transition-transform duration-200',
                on ? 'translate-x-[22px]' : 'translate-x-[2px]',
              )}
            />
          </button>
        </div>
        {on && app.subApps.length > 0 ? (
          <div role="group" aria-label={t(`${app.id}.app.name`)} className="mt-3 flex flex-wrap gap-2">
            {app.subApps.map(sub => {
              const subOn = subsOn.some(other => other.id === sub.id);
              const last = subOn && subsOn.length === 1;
              return (
                <button
                  key={sub.id}
                  type="button"
                  aria-pressed={subOn}
                  disabled={disabled || last}
                  onClick={() => onChange(setSubApp(value, app, sub.id, !subOn))}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
                    'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 disabled:cursor-default',
                    subOn ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  {subOn ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                  {t(`${app.id}.app.${sub.id}` as Parameters<typeof t>[0])}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}

/** A row with a handle at its start, to drag it to another place in the list. */
function SortableRow({ children, app, disabled }: { children: ReactNode; app: AppInfo; disabled: boolean }) {
  const t = useTranslations();
  const name = t(`${app.id}.app.name`);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: app.id, disabled });

  return (
    <li
      ref={setNodeRef}
      data-app={app.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex gap-3.5 bg-card py-3.5 pr-4 pl-1', isDragging && 'relative z-10 shadow-lg ring-1 ring-line-strong')}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t('apps.move', { name })}
        title={t('apps.move', { name })}
        className={cn(
          '-mr-2.5 flex h-10 w-8 shrink-0 touch-none items-center justify-center rounded-md text-ink-faint transition-colors',
          'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
          disabled ? 'cursor-not-allowed' : 'cursor-grab hover:text-ink active:cursor-grabbing',
        )}
      >
        <GripVertical size={16} aria-hidden="true" />
      </button>
      {children}
    </li>
  );
}

interface AppPickerProps {
  value: string[];
  onChange(keys: string[]): void;
  disabled?: boolean;
  /** Each row can be dragged to another place: the order of the rows is the order of the rail. */
  sortable?: boolean;
}

/**
 * Every app with a switch, and under an app that is on, its parts to keep or
 * leave out. Each row in the app's own colour. At least one part of an app
 * stays on while the app is. The keys it hands back have their apps in the
 * order of its rows.
 */
export function AppPicker({ value, onChange, disabled = false, sortable = false }: AppPickerProps) {
  const t = useTranslations();
  // Kept here, so an app stays in its row while its switch goes off and on again.
  const [rows, setRows] = useState<AppId[]>(() => (sortable ? rowsOf(value) : APPS.map(app => app.id)));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Keys that arrive in another order than the rows have, as after a save elsewhere, put the rows in theirs.
  const inUse = enabledApps(value).map(app => app.id);
  if (sortable && rows.filter(id => inUse.includes(id)).join() !== inUse.join()) setRows(rowsOf(value));

  const accessibility = useMemo(() => {
    const name = (id: UniqueIdentifier) => t(`${id as AppId}.app.name`);
    const place = (id: UniqueIdentifier) => ({ position: rows.indexOf(id as AppId) + 1, total: rows.length });
    const announcements: Announcements = {
      onDragStart: ({ active }) => t('apps.drag.pickedUp', { name: name(active.id) }),
      onDragOver: ({ active, over }) => (over ? t('apps.drag.moved', { name: name(active.id), ...place(over.id) }) : undefined),
      onDragEnd: ({ active, over }) =>
        over ? t('apps.drag.dropped', { name: name(active.id), ...place(over.id) }) : t('apps.drag.canceled', { name: name(active.id) }),
      onDragCancel: ({ active }) => t('apps.drag.canceled', { name: name(active.id) }),
    };
    return { announcements, screenReaderInstructions: { draggable: t('apps.drag.instructions') } };
  }, [t, rows]);

  const change = (keys: string[]): void => onChange(arrange(keys, rows));

  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    const from = rows.indexOf(active.id as AppId);
    const to = over ? rows.indexOf(over.id as AppId) : -1;
    if (from === -1 || to === -1 || from === to) return;
    const moved = arrayMove(rows, from, to);
    setRows(moved);
    onChange(arrange(value, moved));
  };

  const list = 'divide-y divide-line overflow-hidden rounded-xl border border-line bg-card';

  if (!sortable) {
    return (
      <ul className={list}>
        {rows.map(id => (
          <li key={id} data-app={id} className="flex gap-3.5 px-4 py-3.5">
            <AppRow app={appInfo(id)} value={value} disabled={disabled} onChange={change} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <DndContext id="app-picker" sensors={sensors} collisionDetection={closestCenter} modifiers={[vertical]} accessibility={accessibility} onDragEnd={onDragEnd}>
      <SortableContext items={rows} strategy={verticalListSortingStrategy}>
        <ul className={list}>
          {rows.map(id => (
            <SortableRow key={id} app={appInfo(id)} disabled={disabled}>
              <AppRow app={appInfo(id)} value={value} disabled={disabled} onChange={change} />
            </SortableRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
