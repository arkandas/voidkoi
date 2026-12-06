'use client';

import { Archive as ArchiveIcon, ArchiveRestore, MoreHorizontal, Trash } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { PageHeader, PageLayout } from '@/components/layout/page-layout';
import { ActionMenu, EmptyState, Spinner, useToast } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useApiError } from '@/lib/use-api-error';
import { StageChip, Thumb } from '@/modules/projects/components/bits';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api } from '@/modules/projects/lib/api';
import type { ProjectSummary } from '@/modules/projects/lib/api-types';
import { projectHref } from '@/modules/projects/lib/routes';

/** The projects put away: out of the tracker, and still whole. */
export function Archive() {
  const t = useTranslations('projects');
  const locale = useLocale();
  const toast = useToast();
  const apiError = useApiError();
  const { refresh } = useProjects();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.list('archive').then(
      loaded => {
        if (!current) return;
        setProjects(loaded);
        setFailed(null);
      },
      error => {
        if (current) setFailed(apiError(error, 'loadFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, apiError]);

  const leave = async (project: ProjectSummary, work: () => Promise<unknown>, said: string): Promise<void> => {
    try {
      await work();
      setProjects(current => current?.filter(other => other.id !== project.id) ?? null);
      refresh();
      toast.show(said);
    } catch (error) {
      toast.show(apiError(error, 'saveFailed'), 'error');
    }
  };

  return (
    <PageLayout header={<PageHeader icon={<ArchiveIcon size={18} />} title={t('nav.archive')} />}>
      {failed && !projects ? (
        <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} />
      ) : !projects ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState className="py-20" icon={<ArchiveIcon size={24} />} title={t('archive.empty')} />
      ) : (
        <ul className="space-y-0.5 text-sm">
          {projects.map(project => (
            <li key={project.id} className="flex min-h-14 items-center gap-1 rounded-xl transition-colors hover:bg-muted">
              <Link
                href={projectHref(project.id)}
                className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl py-1.5 pr-1 pl-3 focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 sm:grid-cols-[minmax(0,1fr)_10.5rem_7rem]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Thumb project={project} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{project.name}</span>
                    {project.summary ? <span className="block truncate text-xs text-ink-muted">{project.summary}</span> : null}
                  </span>
                </span>
                <span>
                  <StageChip stage={project.stage} hold={project.hold !== null} />
                </span>
                <span className="hidden whitespace-nowrap text-ink-muted tabular-nums sm:block">{project.archivedAt ? formatDate(project.archivedAt, locale) : ''}</span>
              </Link>
              <ActionMenu
                label={t('archive.actions', { name: project.name })}
                triggerClassName="mr-1.5 size-9"
                actions={[
                  {
                    label: t('project.unarchive'),
                    icon: ArchiveRestore,
                    onSelect: () => void leave(project, () => api.update(project.id, { archived: false }), t('archive.restored', { name: project.name })),
                  },
                  {
                    label: t('project.delete'),
                    icon: Trash,
                    danger: true,
                    onSelect: () => void leave(project, () => api.trash(project.id), t('project.trashed', { name: project.name })),
                  },
                ]}
              >
                <MoreHorizontal size={18} aria-hidden="true" />
              </ActionMenu>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
}
