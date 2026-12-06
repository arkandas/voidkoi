'use client';

import { Calendar, Check, Clock, MoreHorizontal, Pencil, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ActionMenu } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useFormat } from '@/modules/projects/components/bits';
import type { MilestoneDto } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';

interface MilestoneRowProps {
  milestone: MilestoneDto;
  onToggle(milestone: MilestoneDto): void;
  /** With these, the row has a menu to change or delete it. */
  onEdit?(milestone: MilestoneDto): void;
  onDelete?(milestone: MilestoneDto): void;
}

/** One milestone: a box to tick, what it is, and the day it is due or was reached. */
export function MilestoneRow({ milestone, onToggle, onEdit, onDelete }: MilestoneRowProps) {
  const t = useTranslations('projects.milestones');
  const format = useFormat();
  const done = milestone.doneOn !== null;
  const late = !done && milestone.due !== null && milestone.due < today();
  const day = milestone.doneOn ?? milestone.due;

  return (
    <li className="flex min-h-11 items-center gap-3 border-b border-line py-2 last:border-b-0 last:pb-0">
      <button
        type="button"
        onClick={() => onToggle(milestone)}
        aria-pressed={done}
        aria-label={done ? t('reopen', { title: milestone.title }) : t('reach', { title: milestone.title })}
        title={done ? t('reopen', { title: milestone.title }) : t('reach', { title: milestone.title })}
        className={cn(
          'flex size-7 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-200 sm:size-6',
          'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
          done ? 'border-accent bg-accent text-accent-ink' : 'check-edge hover:border-accent hover:bg-accent-soft',
        )}
      >
        {done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}
      </button>
      <span className={cn('min-w-0 flex-1 text-[15px] leading-snug break-words', done ? 'font-medium text-ink-muted line-through' : 'font-semibold text-ink')}>
        {milestone.title}
      </span>
      {day ? (
        <span
          className={cn(
            'flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums',
            late ? 'border-danger bg-danger-soft text-danger' : 'date-chip text-ink-muted',
          )}
        >
          {late ? <Clock size={12} aria-hidden="true" /> : <Calendar size={12} aria-hidden="true" />}
          {format.day(day)}
        </span>
      ) : null}
      {onEdit && onDelete ? (
        <ActionMenu
          label={t('actions', { title: milestone.title })}
          triggerClassName="-mr-1.5 size-8"
          actions={[
            { label: t('edit'), icon: Pencil, onSelect: () => onEdit(milestone) },
            { label: t('delete'), icon: Trash, danger: true, onSelect: () => onDelete(milestone) },
          ]}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </ActionMenu>
      ) : null}
    </li>
  );
}
