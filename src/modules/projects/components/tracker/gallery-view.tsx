'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { Cover, KindIcons, ProgressBar, StageChip, useFormat } from '@/modules/projects/components/bits';
import type { ProjectSummary } from '@/modules/projects/lib/api-types';
import { projectHref } from '@/modules/projects/lib/routes';
import { startDay } from '@/modules/projects/lib/stages';

function GalleryCard({ project }: { project: ProjectSummary }) {
  const t = useTranslations('projects.tracker');
  const format = useFormat();
  const { total, done } = project.progress;
  const started = startDay(project.stages);
  return (
    <li>
      <Link
        href={projectHref(project.id)}
        className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-xs transition-colors hover:border-line-strong focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-muted">
          <Cover project={project} />
          <span className="absolute top-2 left-2 rounded-full shadow-xs">
            <StageChip stage={project.stage} hold={project.hold !== null} className="border-transparent bg-card" />
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 px-3.5 pt-3 pb-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-[15px] leading-[22px] font-semibold text-ink">{project.name}</h3>
            <KindIcons kinds={project.kinds} />
          </div>
          {project.summary ? <p className="line-clamp-2 text-[13px] leading-normal text-ink-muted">{project.summary}</p> : null}
          <div className="mt-auto flex items-center gap-2 pt-2 text-xs font-medium text-ink-muted tabular-nums">
            {total > 0 ? (
              <>
                <ProgressBar value={done / total} />
                <span>
                  {done}/{total}
                </span>
              </>
            ) : started ? (
              <span>{t('started', { date: format.day(started) })}</span>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

/** A card with its picture for each project, in three groups: what is being worked on, ideas, and what is done. */
export function GalleryView({ projects }: { projects: ProjectSummary[] }) {
  const t = useTranslations('projects.tracker');
  const groups = [
    { label: t('inProgress'), items: projects.filter(project => project.stage !== 'IDEA' && project.stage !== 'DONE') },
    { label: t('ideas'), items: projects.filter(project => project.stage === 'IDEA') },
    { label: t('done'), items: projects.filter(project => project.stage === 'DONE') },
  ].filter(group => group.items.length > 0);

  return (
    <div className="space-y-7">
      {groups.map(group => (
        <section key={group.label}>
          <h2 className="mb-3 flex items-center gap-2 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">
            {group.label}
            <span className="tabular-nums">{group.items.length}</span>
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
            {group.items.map(project => (
              <GalleryCard key={project.id} project={project} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
