'use client';

import { ChartGantt, Columns3, FolderKanban, LayoutGrid, List, Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { PageHeader, PageLayout } from '@/components/layout/page-layout';
import { Button, EmptyState, IconButton, Segmented, Spinner, useToast } from '@/components/ui';
import { useApiError } from '@/lib/use-api-error';
import { useStoredState } from '@/lib/use-stored-state';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api, type NewProject } from '@/modules/projects/lib/api';
import type { ProjectSummary, Stage } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';

import { BoardView } from './board-view';
import { GalleryView } from './gallery-view';
import { ListView } from './list-view';
import { NewProjectDialog } from './new-project-dialog';
import { TimelineView } from './timeline-view';

const VIEWS = ['board', 'gallery', 'list', 'timeline'] as const;
type View = (typeof VIEWS)[number];
const VIEW_ICONS = { board: Columns3, gallery: LayoutGrid, list: List, timeline: ChartGantt } as const;

const MADE_OF = ['all', 'hardware', 'software'] as const;
type MadeOf = (typeof MADE_OF)[number];

/** Every project in hand, seen as a board, a gallery, a list or a timeline. */
export function Tracker() {
  const t = useTranslations('projects');
  const toast = useToast();
  const apiError = useApiError();
  const { refresh } = useProjects();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useStoredState<View>('voidkoi-projects-view', 'board', VIEWS);
  const [madeOf, setMadeOf] = useState<MadeOf>('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<Stage | null>(null);

  useEffect(() => {
    let current = true;
    api.list().then(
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

  const move = useCallback(
    async (project: ProjectSummary, stage: Stage): Promise<void> => {
      const before = projects;
      // Shown where it was dropped at once, and put back should the server say no.
      setProjects(current => current?.map(other => (other.id === project.id ? { ...other, stage, hold: null } : other)) ?? null);
      try {
        const saved = await api.setStage(project.id, stage, today());
        setProjects(current => current?.map(other => (other.id === saved.id ? saved : other)) ?? null);
      } catch (error) {
        setProjects(before);
        toast.show(apiError(error, 'saveFailed'), 'error');
      }
    },
    [projects, toast, apiError],
  );

  const create = async (input: NewProject, picture: File | null): Promise<void> => {
    try {
      let created = await api.create(input);
      if (picture) {
        try {
          const { file } = await api.upload(created.id, picture);
          created = await api.update(created.id, { coverId: file.id });
        } catch (error) {
          // The project is made; only its picture is missing.
          toast.show(apiError(error, 'uploadFailed'), 'error');
        }
      }
      setProjects(current => [created, ...(current ?? [])]);
      setCreating(null);
      refresh();
    } catch (error) {
      toast.show(apiError(error, 'saveFailed'), 'error');
      throw error;
    }
  };

  const words = query.trim().toLocaleLowerCase();
  const shown = (projects ?? []).filter(project => {
    if (madeOf === 'hardware' && !project.kinds.includes('HARDWARE')) return false;
    if (madeOf === 'software' && !project.kinds.some(kind => kind !== 'HARDWARE')) return false;
    return !words || `${project.name} ${project.summary} ${project.tags.join(' ')}`.toLocaleLowerCase().includes(words);
  });

  let body;
  if (failed && !projects) {
    body = <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} />;
  } else if (!projects) {
    body = (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  } else if (projects.length === 0) {
    body = (
      <EmptyState
        className="py-20"
        icon={<FolderKanban size={24} />}
        title={t('tracker.empty')}
        action={
          <Button icon={<Plus size={16} />} onClick={() => setCreating('IDEA')}>
            {t('tracker.new')}
          </Button>
        }
      />
    );
  } else if (shown.length === 0) {
    body = <EmptyState icon={<Search size={24} />} title={words ? t('tracker.noResults', { query: query.trim() }) : t('tracker.noneOfKind')} />;
  } else if (view === 'board') {
    body = <BoardView projects={shown} onMove={(project, stage) => void move(project, stage)} onNew={setCreating} />;
  } else if (view === 'gallery') {
    body = <GalleryView projects={shown} />;
  } else if (view === 'list') {
    body = <ListView projects={shown} />;
  } else {
    body = <TimelineView projects={shown} />;
  }

  const viewOptions = VIEWS.map(value => ({ value, label: t(`tracker.views.${value}`), icon: VIEW_ICONS[value] }));

  return (
    <PageLayout
      header={
        <PageHeader
          icon={<FolderKanban size={18} />}
          title={t('nav.projects')}
          action={
            <>
              <Button icon={<Plus size={16} />} onClick={() => setCreating('IDEA')} className="hidden sm:inline-flex">
                {t('tracker.new')}
              </Button>
              <IconButton variant="default" label={t('tracker.new')} icon={<Plus size={18} />} onClick={() => setCreating('IDEA')} className="sm:hidden" />
            </>
          }
        />
      }
    >
      {projects && projects.length > 0 ? (
        <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2">
          <Segmented
            ariaLabel={t('fields.kind')}
            value={madeOf}
            onChange={setMadeOf}
            options={MADE_OF.map(value => ({ value, label: t(`tracker.madeOf.${value}`) }))}
          />
          <div className="flex-1" />
          <div className="relative order-last w-full sm:order-none sm:w-64">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Escape') setQuery('');
              }}
              placeholder={t('tracker.search')}
              aria-label={t('tracker.search')}
              className="h-9 w-full rounded-lg border border-line bg-raised pr-3 pl-9 text-base text-ink outline-hidden transition-colors placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/25 sm:text-sm dark:bg-card [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <Segmented ariaLabel={t('tracker.view')} iconOnly value={view} onChange={setView} options={viewOptions} className="xl:hidden" />
          <Segmented ariaLabel={t('tracker.view')} value={view} onChange={setView} options={viewOptions} className="hidden xl:inline-flex" />
        </div>
      ) : null}

      {body}

      <NewProjectDialog stage={creating} onClose={() => setCreating(null)} onCreate={create} />
    </PageLayout>
  );
}
