'use client';

import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheckBig,
  Download,
  Flag,
  FolderKanban,
  LayoutDashboard,
  MoreHorizontal,
  Newspaper,
  NotebookPen,
  Package,
  Paperclip,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Tag,
  Trash,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { BarTabs } from '@/components/layout/app-nav';
import { PageHeader } from '@/components/layout/page-layout';
import { ActionMenu, Button, Confirm, IconButton, useToast, type MenuAction } from '@/components/ui';
import { daysBetween } from '@/lib/days';
import { useApiError } from '@/lib/use-api-error';
import { StageChip, useFormat } from '@/modules/projects/components/bits';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api, download, urls } from '@/modules/projects/lib/api';
import { STAGES, type ProjectDetail, type Stage } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';
import { PLACE_HREFS, projectHref, sectionOfPath, type Section } from '@/modules/projects/lib/routes';
import { stageIndex } from '@/modules/projects/lib/stages';

import { DetailsDialog } from './details-dialog';
import { HoldDialog } from './hold-dialog';
import { ProjectProvider, useProject } from './project-context';

const SECTION_ICONS: Record<Section, LucideIcon> = {
  overview: LayoutDashboard,
  log: NotebookPen,
  milestones: Flag,
  parts: Package,
  files: Paperclip,
  releases: Tag,
  article: Newspaper,
};

const strong = (chunks: ReactNode) => <b className="font-semibold text-ink">{chunks}</b>;

/** Where a project stands against its dates, in a line: its target and the days left, or when it finished. */
export function useStanding(project: ProjectDetail): ReactNode {
  const t = useTranslations('projects.project');
  const format = useFormat();
  if (project.stages.DONE) return t.rich('finishedOn', { date: format.day(project.stages.DONE), b: strong });
  if (project.hold) return t.rich('heldSince', { date: format.day(project.hold.since), b: strong });
  if (project.target) {
    const days = daysBetween(today(), project.target);
    const date = format.day(project.target);
    if (days === 0) return t.rich('targetToday', { date, b: strong });
    return days > 0 ? t.rich('targetLeft', { date, days, b: strong }) : t.rich('targetLate', { date, days: -days, b: strong });
  }
  return project.stages.IDEA ? t.rich('startedOn', { date: format.day(project.stages.IDEA), b: strong }) : null;
}

/** The sections a project's page has. Parts is for projects with hardware in them. */
export function sectionsOf(project: Pick<ProjectDetail, 'kinds'>): Section[] {
  const all: Section[] = ['overview', 'log', 'milestones', 'parts', 'files', 'releases', 'article'];
  return all.filter(section => section !== 'parts' || project.kinds.includes('HARDWARE'));
}

function Frame({ children }: { children: ReactNode }) {
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const apiError = useApiError();
  const { refresh } = useProjects();
  const { project, change, askToWrite } = useProject();
  const standing = useStanding(project);
  const [editing, setEditing] = useState(false);
  const [holding, setHolding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [movingBack, setMovingBack] = useState<Stage | null>(null);
  const section = sectionOfPath(pathname);
  const held = project.hold !== null;

  const move = (stage: Stage): void => {
    if (stage === project.stage) return;
    // Going back forgets when the later stages began, so it asks first.
    if (stageIndex(stage) < stageIndex(project.stage)) setMovingBack(stage);
    else void change(() => api.setStage(project.id, stage, today()));
  };

  const write = (): void => {
    if (section === 'log') {
      document.getElementById('project-entry')?.focus();
      return;
    }
    askToWrite();
    router.push(projectHref(project.id, 'log'));
  };

  const trash = async (): Promise<void> => {
    try {
      await api.trash(project.id);
      refresh();
      toast.show(t('project.trashed', { name: project.name }));
      router.push(PLACE_HREFS.projects);
    } catch (error) {
      toast.show(apiError(error, 'deleteFailed'), 'error');
    }
  };

  const holdAction: MenuAction = held
    ? { label: t('project.resume'), icon: Play, onSelect: () => void change(() => api.setHold(project.id, false, today())) }
    : { label: t('project.hold'), icon: Pause, onSelect: () => setHolding(true), hidden: project.stage === 'DONE' };

  const stageActions: MenuAction[] = [
    ...STAGES.map(stage => ({
      label: t(`stages.${stage}`),
      icon: stage === project.stage ? CircleCheckBig : Circle,
      onSelect: () => move(stage),
    })),
    holdAction,
  ];

  const editAction: MenuAction = { label: t('project.edit'), icon: Pencil, onSelect: () => setEditing(true) };
  const moreActions: MenuAction[] = [
    {
      label: project.pinned ? t('project.unpin') : t('project.pin'),
      icon: project.pinned ? PinOff : Pin,
      onSelect: () => void change(() => api.update(project.id, { pinned: !project.pinned })),
    },
    { label: t('project.downloadFiles'), icon: Download, onSelect: () => download(urls.allFiles(project.id)), hidden: project.files.length === 0 },
    {
      label: project.archivedAt ? t('project.unarchive') : t('project.archive'),
      icon: project.archivedAt ? ArchiveRestore : Archive,
      onSelect: () => void change(() => api.update(project.id, { archived: !project.archivedAt })),
    },
    { label: t('project.delete'), icon: Trash, danger: true, onSelect: () => setDeleting(true) },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title={project.name}
        icon={<FolderKanban size={18} />}
        lead={
          <Link
            href={PLACE_HREFS.projects}
            aria-label={t('nav.projects')}
            className="-mx-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 lg:hidden"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </Link>
        }
        heading={
          <nav aria-label={t('project.path')} className="flex min-w-0 items-center gap-1 text-[15px] font-medium text-ink-muted">
            <Link
              href={PLACE_HREFS.projects}
              className="hidden shrink-0 rounded-md px-1.5 py-1 transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50 lg:block"
            >
              {t('nav.projects')}
            </Link>
            <ChevronRight size={15} aria-hidden="true" className="hidden shrink-0 text-ink-faint lg:block" />
            <span className="truncate px-0.5 text-lg font-bold tracking-tight text-ink">{project.name}</span>
          </nav>
        }
        action={
          <>
            <ActionMenu
              label={t('project.stageMenu')}
              actions={stageActions}
              triggerClassName="hidden h-10 gap-2 border border-line-strong bg-surface pr-2.5 pl-3 text-ink sm:inline-flex"
            >
              <StageChip stage={project.stage} hold={held} className="border-0 bg-transparent p-0 text-sm font-semibold text-ink" />
              <ChevronDown size={16} aria-hidden="true" className="text-ink-muted" />
            </ActionMenu>
            <Button icon={<Plus size={16} />} onClick={write} className="hidden sm:inline-flex">
              {t('log.add')}
            </Button>
            <IconButton variant="default" label={t('log.add')} icon={<Plus size={18} />} onClick={write} className="sm:hidden" />
            {/* A phone's header has no room for the stage menu: holding a project is in this one there. */}
            <ActionMenu label={t('project.more')} actions={[editAction, holdAction, ...moreActions]} triggerClassName="size-10 sm:hidden">
              <MoreHorizontal size={17} aria-hidden="true" />
            </ActionMenu>
            <ActionMenu label={t('project.more')} actions={[editAction, ...moreActions]} triggerClassName="hidden size-10 sm:inline-flex">
              <MoreHorizontal size={17} aria-hidden="true" />
            </ActionMenu>
          </>
        }
      />

      <div className="scrollbar-hidden flex shrink-0 items-center justify-between gap-4 overflow-x-auto border-b border-line px-3 py-2 sm:px-4 lg:px-5">
        <BarTabs
          label={t('project.sections')}
          className="shrink-0"
          tabs={sectionsOf(project).map(id => ({ href: projectHref(project.id, id), label: t(`sections.${id}`), Icon: SECTION_ICONS[id], current: id === section }))}
        />
        {standing ? <p className="hidden shrink-0 text-[13px] whitespace-nowrap text-ink-muted tabular-nums md:block">{standing}</p> : null}
      </div>

      {children}

      <DetailsDialog project={editing ? project : null} onClose={() => setEditing(false)} onSave={changes => change(() => api.update(project.id, changes))} />
      <HoldDialog open={holding} onClose={() => setHolding(false)} onHold={reason => change(() => api.setHold(project.id, true, today(), reason))} />
      <Confirm
        open={movingBack !== null}
        title={movingBack ? t('project.moveBackTitle', { stage: t(`stages.${movingBack}`) }) : ''}
        confirmLabel={movingBack ? t('project.moveBackConfirm', { stage: t(`stages.${movingBack}`) }) : tCommon('save')}
        onCancel={() => setMovingBack(null)}
        onConfirm={async () => {
          if (movingBack) await change(() => api.setStage(project.id, movingBack, today()));
          setMovingBack(null);
        }}
      >
        {t('project.moveBackBody')}
      </Confirm>
      <Confirm
        open={deleting}
        title={t('project.deleteTitle')}
        confirmLabel={t('project.delete')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          await trash();
          setDeleting(false);
        }}
      >
        {t.rich('project.deleteBody', { name: project.name, b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
    </div>
  );
}

/** A project's page: its name and what can be done with it, its sections as tabs, and the open section under them. */
export function ProjectFrame({ id, children }: { id: number; children: ReactNode }) {
  return (
    <ProjectProvider id={id}>
      <Frame>{children}</Frame>
    </ProjectProvider>
  );
}
