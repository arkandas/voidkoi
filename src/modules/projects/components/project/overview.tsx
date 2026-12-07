'use client';

import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Flag,
  FolderKanban,
  Link2,
  ListChecks,
  Milestone,
  MoreHorizontal,
  NotebookPen,
  Package,
  Paperclip,
  Pencil,
  Plus,
  Tag,
  Trash,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { AppIcon } from '@/components/brand/mark';
import { Markdown } from '@/components/markdown';
import { ActionMenu, Badge, Confirm } from '@/components/ui';
import { daysBetween } from '@/lib/days';
import { cn } from '@/lib/cn';
import { appOfPath } from '@/modules/registry';
import { KIND_ICONS, pictureFit, ProgressBar, StageChip, useFormat } from '@/modules/projects/components/bits';
import { api, urls, type LinkInput } from '@/modules/projects/lib/api';
import { STAGES, type LinkDto, type Stage } from '@/modules/projects/lib/api-types';
import { isPicture } from '@/modules/projects/lib/file-groups';
import { today } from '@/modules/projects/lib/format';
import { shortAddress } from '@/modules/projects/lib/links';
import { totalCost } from '@/modules/projects/lib/money';
import { projectHref, type Section } from '@/modules/projects/lib/routes';
import { stageIndex } from '@/modules/projects/lib/stages';

import { DetailsDialog } from './details-dialog';
import { EntryView, Feed } from './entry';
import { LinkDialog, type LinkDialogState } from './link-dialog';
import { MilestoneRow } from './milestone-row';
import { useToggleMilestone } from './milestones';
import { useProject } from './project-context';
import { SectionBody, TitledCard, cardLink } from './section';
import { useEntryActions } from './use-entry-actions';

/** The five stages in a row: the ones behind ticked, the one it is in marked, each with the day it began and how long it took. */
function Lifecycle({ onMove }: { onMove(stage: Stage): void }) {
  const t = useTranslations('projects');
  const format = useFormat();
  const { project } = useProject();
  const at = stageIndex(project.stage);
  const finished = project.stage === 'DONE';

  return (
    <ol className="grid grid-cols-5">
      {STAGES.map((stage, index) => {
        const past = finished || index < at;
        const now = !finished && index === at;
        const since = project.stages[stage];
        const until = STAGES.slice(index + 1)
          .map(other => project.stages[other])
          .find(Boolean);
        const days = since && stage !== 'DONE' && (past || now) ? daysBetween(since, until ?? today()) : null;
        const name = t(`stages.${stage}`);
        return (
          <li
            key={stage}
            className={cn(
              'relative flex min-w-0 flex-col pr-2 before:absolute before:top-[13px] before:right-0 before:left-7 before:h-0.5 last:before:hidden',
              past && index < STAGES.length - 1 && (finished || index < at) ? 'before:bg-accent' : 'before:bg-line-strong',
            )}
          >
            <button
              type="button"
              onClick={() => onMove(stage)}
              disabled={stage === project.stage}
              aria-label={t('project.moveTo', { stage: name })}
              title={stage === project.stage ? name : t('project.moveTo', { stage: name })}
              className={cn(
                'relative mb-2 flex size-7 items-center justify-center rounded-full border-2 transition-[border-color,box-shadow]',
                'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 enabled:hover:border-accent',
                past ? 'border-accent bg-accent text-accent-ink' : now ? 'border-accent bg-card ring-4 ring-accent/20' : 'border-line-strong bg-card',
              )}
            >
              {past ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : now ? <span className="size-2.5 rounded-full bg-accent" /> : null}
            </button>
            <span className={cn('truncate text-sm', past || now ? 'font-semibold text-ink' : 'font-medium text-ink-muted')}>{name}</span>
            {since && (past || now) ? <span className="truncate text-xs leading-[18px] text-ink-muted tabular-nums">{format.day(since)}</span> : null}
            {days ? (
              <span className="hidden truncate text-xs leading-[18px] text-ink-muted tabular-nums sm:block">
                {now ? t('project.daysSoFar', { days }) : t('project.days', { days })}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function SectionLink({ projectId, section, children }: { projectId: number; section: Section; children: ReactNode }) {
  return (
    <Link href={projectHref(projectId, section)} className={cardLink}>
      {children}
      <ChevronRight size={14} aria-hidden="true" />
    </Link>
  );
}

/** A project at a glance: its stages, what it is, what comes next, the latest in its log and what it holds. */
export function Overview() {
  const t = useTranslations('projects');
  const format = useFormat();
  const { project, change } = useProject();
  const toggle = useToggleMilestone();
  const { actionsFor, openPicture, dialogs } = useEntryActions();
  const [editing, setEditing] = useState(false);
  const [movingBack, setMovingBack] = useState<Stage | null>(null);
  const [linkDialog, setLinkDialog] = useState<LinkDialogState>(null);
  const [deletingLink, setDeletingLink] = useState<LinkDto | null>(null);

  const open = project.milestones.filter(milestone => milestone.doneOn === null).slice(0, 3);
  const done = project.milestones.length - project.milestones.filter(milestone => milestone.doneOn === null).length;
  const written = project.entries.filter(entry => entry.kind === 'NOTE' || entry.kind === 'DECISION' || entry.kind === 'PROBLEM');
  const latest = (written.length > 0 ? written : project.entries).slice(0, 2);
  const pictures = project.files.filter(isPicture).slice(0, 6);
  const released = project.releases.filter(release => release.releasedOn !== null).slice(0, 2);
  const cost = totalCost(project.parts);
  const toOrder = project.parts.filter(part => part.status === 'TO_ORDER').length;
  const hasParts = project.kinds.includes('HARDWARE');
  const started = project.stages.IDEA ?? project.stages.DESIGN ?? project.stages.BUILD ?? project.stages.TEST;

  const move = (stage: Stage): void => {
    if (stageIndex(stage) < stageIndex(project.stage)) setMovingBack(stage);
    else void change(() => api.setStage(project.id, stage, today()));
  };

  const saveLink = (input: LinkInput): Promise<boolean> =>
    linkDialog?.mode === 'edit' ? change(() => api.updateLink(project.id, linkDialog.link.id, input)) : change(() => api.addLink(project.id, input));

  const row = 'flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-sm first:pt-0 last:border-b-0 last:pb-0';

  return (
    <SectionBody>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20.5rem] lg:items-start">
        <TitledCard icon={<Milestone size={17} />} title={t('overview.lifecycle')} className="lg:col-span-2">
          <Lifecycle onMove={move} />
        </TitledCard>

        <div className="flex min-w-0 flex-col gap-4">
          <TitledCard
            icon={<FolderKanban size={17} />}
            title={t('overview.about')}
            action={
              <button type="button" onClick={() => setEditing(true)} className={cardLink}>
                <Pencil size={13} aria-hidden="true" />
                {t('overview.edit')}
              </button>
            }
          >
            <div className="@container">
              <div className={cn('grid gap-4', project.cover && '@lg:grid-cols-[minmax(0,1fr)_13rem] @lg:items-start')}>
                <div className="min-w-0">
                  {project.about ? (
                    <Markdown className="project-prose text-[15px] leading-relaxed text-ink">{project.about}</Markdown>
                  ) : project.summary ? (
                    <p className="text-[15px] leading-relaxed text-ink">{project.summary}</p>
                  ) : (
                    <p className="text-sm text-ink-muted">{t('overview.noAbout')}</p>
                  )}
                  {project.tags.length > 0 ? (
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {project.tags.map(tag => (
                        <Badge key={tag} tone="neutral" className="border-0 bg-muted">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
                {project.cover ? (
                  <figure className="aspect-[4/3] w-full max-w-80 overflow-hidden rounded-[10px] bg-muted ring-1 ring-black/10 ring-inset dark:ring-white/10">
                    <img src={urls.thumb(project.cover.id)} alt="" className={cn('size-full', pictureFit(project.cover))} />
                  </figure>
                ) : null}
              </div>
            </div>
          </TitledCard>

          <TitledCard
            icon={<Flag size={17} />}
            title={t('sections.milestones')}
            action={
              <SectionLink projectId={project.id} section="milestones">
                {project.milestones.length > 0 ? t('milestones.count', { done, total: project.milestones.length }) : t('overview.open')}
              </SectionLink>
            }
          >
            {open.length > 0 ? (
              <ul>
                {open.map(milestone => (
                  <MilestoneRow key={milestone.id} milestone={milestone} onToggle={toggle} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{project.milestones.length > 0 ? t('overview.allReached') : t('milestones.empty')}</p>
            )}
          </TitledCard>

          <TitledCard
            icon={<NotebookPen size={17} />}
            title={t('sections.log')}
            action={
              <SectionLink projectId={project.id} section="log">
                {t('overview.allEntries')}
              </SectionLink>
            }
          >
            {latest.length > 0 ? (
              <Feed>
                {latest.map(entry => (
                  <EntryView key={entry.id} entry={entry} onPicture={openPicture} actions={written.includes(entry) ? actionsFor(entry) : undefined} />
                ))}
              </Feed>
            ) : (
              <p className="text-sm text-ink-muted">{t('log.empty')}</p>
            )}
          </TitledCard>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <TitledCard icon={<ListChecks size={17} />} title={t('overview.details')}>
            <dl>
              <div className={row}>
                <dt className="shrink-0 text-ink-muted">{t('fields.stage')}</dt>
                <dd>
                  <StageChip stage={project.stage} hold={project.hold !== null} />
                </dd>
              </div>
              {project.hold?.reason ? (
                <div className={row}>
                  <dt className="shrink-0 text-ink-muted">{t('overview.onHold')}</dt>
                  <dd className="min-w-0 text-right font-medium text-ink">{project.hold.reason}</dd>
                </div>
              ) : null}
              <div className={row}>
                <dt className="shrink-0 text-ink-muted">{t('fields.kind')}</dt>
                <dd className="flex flex-wrap justify-end gap-x-2.5 gap-y-1 font-medium text-ink">
                  {project.kinds.map(kind => {
                    const Icon = KIND_ICONS[kind];
                    return (
                      <span key={kind} className="flex items-center gap-1.5">
                        <Icon size={14} aria-hidden="true" className="text-ink-muted" />
                        {t(`kinds.${kind}`)}
                      </span>
                    );
                  })}
                </dd>
              </div>
              {started ? (
                <div className={row}>
                  <dt className="shrink-0 text-ink-muted">{t('overview.started')}</dt>
                  <dd className="font-medium text-ink tabular-nums">{format.day(started)}</dd>
                </div>
              ) : null}
              {project.stages.DONE ? (
                <div className={row}>
                  <dt className="shrink-0 text-ink-muted">{t('overview.finished')}</dt>
                  <dd className="font-medium text-ink tabular-nums">{format.day(project.stages.DONE)}</dd>
                </div>
              ) : project.target ? (
                <div className={row}>
                  <dt className="shrink-0 text-ink-muted">{t('fields.target')}</dt>
                  <dd className="font-medium text-ink tabular-nums">{format.day(project.target)}</dd>
                </div>
              ) : null}
            </dl>
          </TitledCard>

          {hasParts ? (
            <TitledCard
              icon={<Package size={17} />}
              title={t('sections.parts')}
              action={
                <SectionLink projectId={project.id} section="parts">
                  {t('overview.open')}
                </SectionLink>
              }
            >
              {project.parts.length > 0 ? (
                <>
                  <div className="flex items-center gap-2.5 text-[13px] text-ink-muted tabular-nums">
                    <span className="whitespace-nowrap">
                      {project.budget !== null
                        ? t.rich('overview.costOf', { cost: format.money(cost), budget: format.money(project.budget), b: chunks => <b className="font-semibold text-ink">{chunks}</b> })
                        : t.rich('overview.cost', { cost: format.money(cost), b: chunks => <b className="font-semibold text-ink">{chunks}</b> })}
                    </span>
                    {project.budget ? <ProgressBar value={cost / project.budget} /> : null}
                  </div>
                  <p className="mt-2.5 text-[13px] text-ink-muted tabular-nums">
                    {t('parts.count', { count: project.parts.length })}
                    {toOrder > 0 ? (
                      <>
                        {' · '}
                        <b className="font-semibold text-ink">{t('overview.toOrder', { count: toOrder })}</b>
                      </>
                    ) : null}
                  </p>
                </>
              ) : (
                <p className="text-sm text-ink-muted">{t('parts.empty')}</p>
              )}
            </TitledCard>
          ) : null}

          <TitledCard
            icon={<Paperclip size={17} />}
            title={t('sections.files')}
            action={
              <SectionLink projectId={project.id} section="files">
                {t('overview.open')}
              </SectionLink>
            }
          >
            {pictures.length > 0 ? (
              <div className="mb-2.5 grid grid-cols-3 gap-1.5">
                {pictures.map(file => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => openPicture(file, pictures)}
                    aria-label={file.name}
                    title={file.name}
                    className="aspect-[4/3] overflow-hidden rounded-lg bg-muted ring-1 ring-black/10 transition-opacity ring-inset hover:opacity-90 focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/40 dark:ring-white/10"
                  >
                    <img src={urls.thumb(file.id)} alt="" loading="lazy" decoding="async" className={cn('size-full', pictureFit(file))} />
                  </button>
                ))}
              </div>
            ) : null}
            <p className="text-[13px] text-ink-muted tabular-nums">{project.files.length > 0 ? t('files.count', { count: project.files.length }) : t('files.empty')}</p>
          </TitledCard>

          {released.length > 0 ? (
            <TitledCard
              icon={<Tag size={17} />}
              title={t('sections.releases')}
              action={
                <SectionLink projectId={project.id} section="releases">
                  {t('overview.open')}
                </SectionLink>
              }
            >
              <dl>
                {released.map(release => (
                  <div key={release.id} className={row}>
                    <dt className="min-w-0 truncate font-medium text-ink">{release.name}</dt>
                    <dd className="shrink-0 text-ink-muted tabular-nums">{format.day(release.releasedOn!)}</dd>
                  </div>
                ))}
              </dl>
            </TitledCard>
          ) : null}

          <TitledCard
            icon={<Link2 size={17} />}
            title={t('links.title')}
            action={
              <button type="button" onClick={() => setLinkDialog({ mode: 'create' })} className={cardLink}>
                <Plus size={14} aria-hidden="true" />
                {t('links.add')}
              </button>
            }
          >
            {project.links.length > 0 ? (
              <ul className="-mx-2 -my-1 flex flex-col gap-0.5">
                {project.links.map(link => {
                  const internal = link.url.startsWith('/');
                  const app = internal ? appOfPath(link.url.split(/[?#]/)[0]!) : null;
                  const body = (
                    <>
                      {app ? (
                        <AppIcon app={app.id} size={28} className="rounded-lg" />
                      ) : (
                        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-ink-muted">
                          <Link2 size={15} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{link.label}</span>
                        <span className="block truncate text-xs text-ink-muted">{shortAddress(link.url)}</span>
                      </span>
                      <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-ink-faint" />
                    </>
                  );
                  const shape = 'flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25';
                  return (
                    <li key={link.id} className="flex items-center gap-0.5">
                      {internal ? (
                        <Link href={link.url} className={shape}>
                          {body}
                        </Link>
                      ) : (
                        <a href={link.url} target="_blank" rel="noopener noreferrer" className={shape}>
                          {body}
                        </a>
                      )}
                      <ActionMenu
                        label={t('links.actions', { name: link.label })}
                        triggerClassName="size-8"
                        actions={[
                          { label: t('links.edit'), icon: Pencil, onSelect: () => setLinkDialog({ mode: 'edit', link }) },
                          { label: t('links.delete'), icon: Trash, danger: true, onSelect: () => setDeletingLink(link) },
                        ]}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </ActionMenu>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{t('links.empty')}</p>
            )}
          </TitledCard>
        </div>
      </div>

      {dialogs}
      <DetailsDialog project={editing ? project : null} onClose={() => setEditing(false)} onSave={changes => change(() => api.update(project.id, changes))} />
      <LinkDialog state={linkDialog} onClose={() => setLinkDialog(null)} onSave={saveLink} />
      <Confirm
        open={movingBack !== null}
        title={movingBack ? t('project.moveBackTitle', { stage: t(`stages.${movingBack}`) }) : ''}
        confirmLabel={movingBack ? t('project.moveBackConfirm', { stage: t(`stages.${movingBack}`) }) : ''}
        onCancel={() => setMovingBack(null)}
        onConfirm={async () => {
          if (movingBack) await change(() => api.setStage(project.id, movingBack, today()));
          setMovingBack(null);
        }}
      >
        {t('project.moveBackBody')}
      </Confirm>
      <Confirm
        open={deletingLink !== null}
        title={t('links.deleteTitle')}
        confirmLabel={t('links.delete')}
        danger
        onCancel={() => setDeletingLink(null)}
        onConfirm={async () => {
          if (deletingLink) await change(() => api.deleteLink(project.id, deletingLink.id), 'deleteFailed');
          setDeletingLink(null);
        }}
      >
        {t.rich('links.deleteBody', { name: deletingLink?.label ?? '', b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
    </SectionBody>
  );
}
