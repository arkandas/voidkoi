'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import { ProgressBar, StageChip, Thumb, useFormat } from '@/modules/projects/components/bits';
import type { ProjectSummary } from '@/modules/projects/lib/api-types';
import { dayOfMoment } from '@/modules/projects/lib/format';
import { projectHref } from '@/modules/projects/lib/routes';
import { stageIndex } from '@/modules/projects/lib/stages';

type SortKey = 'name' | 'stage' | 'progress' | 'target' | 'updated';

const VALUES: Record<SortKey, (project: ProjectSummary) => string | number> = {
  name: project => project.name.toLocaleLowerCase(),
  stage: project => stageIndex(project.stage),
  progress: project => (project.progress.total ? project.progress.done / project.progress.total : -1),
  // Projects with no target come after the ones that have one.
  target: project => project.target ?? '9999',
  updated: project => project.activityAt,
};

const GRID =
  'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.4fr)_10.5rem_7rem] md:grid-cols-[minmax(0,1.4fr)_10.5rem_7rem_6.25rem_6.25rem] xl:grid-cols-[minmax(0,1.2fr)_10.5rem_7rem_minmax(0,1fr)_6.25rem_6.25rem]';

/** A row for each project, sorted by any column. */
export function ListView({ projects }: { projects: ProjectSummary[] }) {
  const t = useTranslations('projects.tracker');
  const format = useFormat();
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: 'updated', ascending: false });

  const rows = [...projects].sort((a, b) => {
    const [x, y] = [VALUES[sort.key](a), VALUES[sort.key](b)];
    return x === y ? 0 : (x < y ? -1 : 1) * (sort.ascending ? 1 : -1);
  });

  const heading = (key: SortKey, label: string, className?: string) => (
    <span role="columnheader" className={className}>
      <button
        type="button"
        onClick={() => setSort(current => ({ key, ascending: current.key === key ? !current.ascending : key === 'name' || key === 'target' }))}
        aria-label={t('sortBy', { column: label })}
        className={cn('flex items-center gap-1 rounded-md px-1 py-0.5 text-left transition-colors hover:text-ink', sort.key === key && 'text-ink')}
      >
        {label}
        {sort.key === key ? sort.ascending ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" /> : null}
      </button>
    </span>
  );

  return (
    <div role="table" aria-label={t('views.list')} className="text-sm">
      <div role="row" className={cn('grid items-center gap-3 px-3 pb-1.5 text-xs font-semibold text-ink-muted', GRID)}>
        {heading('name', t('columns.project'))}
        {heading('stage', t('columns.stage'))}
        {heading('progress', t('columns.milestones'), 'hidden sm:block')}
        <span role="columnheader" className="hidden px-1 xl:block">
          {t('columns.next')}
        </span>
        {heading('target', t('columns.target'), 'hidden md:block')}
        {heading('updated', t('columns.updated'), 'hidden md:block')}
      </div>
      <div role="rowgroup" className="space-y-0.5">
        {rows.map(project => {
          const { total, done, next } = project.progress;
          return (
            <Link
              key={project.id}
              href={projectHref(project.id)}
              role="row"
              className={cn(
                'grid min-h-14 items-center gap-3 rounded-xl px-3 py-1.5 transition-colors hover:bg-muted',
                'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
                GRID,
              )}
            >
              <span role="cell" className="flex min-w-0 items-center gap-3">
                <Thumb project={project} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{project.name}</span>
                  {project.summary ? <span className="block truncate text-xs text-ink-muted">{project.summary}</span> : null}
                </span>
              </span>
              <span role="cell">
                <StageChip stage={project.stage} hold={project.hold !== null} />
              </span>
              <span role="cell" className="hidden items-center gap-2 text-xs font-medium text-ink-muted tabular-nums sm:flex">
                {total > 0 ? (
                  <>
                    <ProgressBar value={done / total} />
                    <span>
                      {done}/{total}
                    </span>
                  </>
                ) : null}
              </span>
              <span role="cell" className="hidden truncate px-1 text-ink-muted xl:block">
                {project.hold ? project.hold.reason : (next?.title ?? '')}
              </span>
              <span role="cell" className="hidden px-1 whitespace-nowrap text-ink-muted tabular-nums md:block">
                {project.target ? format.day(project.target) : ''}
              </span>
              <span role="cell" className="hidden px-1 whitespace-nowrap text-ink-muted tabular-nums md:block">
                {format.day(dayOfMoment(project.activityAt))}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
