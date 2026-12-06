'use client';

import { RotateCcw, Trash as TrashIcon, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { PageHeader, PageLayout } from '@/components/layout/page-layout';
import { Button, Confirm, EmptyState, IconButton, Spinner, useToast } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useApiError } from '@/lib/use-api-error';
import { Thumb } from '@/modules/projects/components/bits';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api } from '@/modules/projects/lib/api';
import type { ProjectSummary } from '@/modules/projects/lib/api-types';

/** The projects deleted: each can be put back, or deleted for good with its files. */
export function Trash() {
  const t = useTranslations('projects');
  const locale = useLocale();
  const toast = useToast();
  const apiError = useApiError();
  const { refresh } = useProjects();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);
  const [emptying, setEmptying] = useState(false);

  useEffect(() => {
    let current = true;
    api.list('trash').then(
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

  const restore = async (project: ProjectSummary): Promise<void> => {
    try {
      await api.restore(project.id);
      setProjects(current => current?.filter(other => other.id !== project.id) ?? null);
      refresh();
      toast.show(t('trash.restored', { name: project.name }), 'success');
    } catch (error) {
      toast.show(apiError(error, 'restoreFailed'), 'error');
    }
  };

  const strong = (chunks: React.ReactNode) => <strong className="text-ink">{chunks}</strong>;

  return (
    <PageLayout
      header={
        <PageHeader
          icon={<TrashIcon size={18} />}
          title={t('nav.trash')}
          action={
            projects && projects.length > 0 ? (
              <Button variant="outline" icon={<Trash2 size={16} />} onClick={() => setEmptying(true)} className="text-danger hover:bg-danger-soft">
                {t('trash.emptyAction')}
              </Button>
            ) : null
          }
        />
      }
    >
      {failed && !projects ? (
        <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} />
      ) : !projects ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState className="py-20" icon={<TrashIcon size={24} />} title={t('trash.empty')} />
      ) : (
        <ul className="space-y-0.5 text-sm">
          {projects.map(project => (
            <li key={project.id} className="flex min-h-14 items-center gap-3 rounded-xl py-1.5 pr-1.5 pl-3 transition-colors hover:bg-muted">
              <Thumb project={project} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{project.name}</span>
                <span className="block truncate text-xs text-ink-muted tabular-nums">
                  {project.deletedAt ? t('trash.deleted', { date: formatDate(project.deletedAt, locale) }) : ''}
                </span>
              </span>
              <Button variant="outline" size="sm" icon={<RotateCcw size={15} />} onClick={() => void restore(project)}>
                {t('trash.restore')}
              </Button>
              <IconButton
                size="sm"
                label={t('trash.deleteForever', { name: project.name })}
                icon={<Trash2 size={16} />}
                onClick={() => setDeleting(project)}
                className="hover:bg-danger-soft hover:text-danger"
              />
            </li>
          ))}
        </ul>
      )}

      <Confirm
        open={deleting !== null}
        title={t('trash.deleteTitle')}
        confirmLabel={t('trash.deleteConfirm')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await api.deleteForever(deleting.id);
            setProjects(current => current?.filter(other => other.id !== deleting.id) ?? null);
          } catch (error) {
            toast.show(apiError(error, 'deleteFailed'), 'error');
          }
          setDeleting(null);
        }}
      >
        {t.rich('trash.deleteBody', { name: deleting?.name ?? '', b: strong })}
      </Confirm>
      <Confirm
        open={emptying}
        title={t('trash.emptyTitle')}
        confirmLabel={t('trash.emptyAction')}
        danger
        onCancel={() => setEmptying(false)}
        onConfirm={async () => {
          try {
            await api.emptyTrash();
            setProjects([]);
          } catch (error) {
            toast.show(apiError(error, 'deleteFailed'), 'error');
          }
          setEmptying(false);
        }}
      >
        {t('trash.emptyBody', { count: projects?.length ?? 0 })}
      </Confirm>
    </PageLayout>
  );
}
