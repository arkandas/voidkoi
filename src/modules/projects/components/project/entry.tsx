'use client';

import { ArrowRight, Check, CircleCheck, Flag, MoreHorizontal, Pause, PenLine, Play, Signpost, Tag, TriangleAlert, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Markdown } from '@/components/markdown';
import { ActionMenu, Badge, type MenuAction } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pictureFit, Thumb, useFormat } from '@/modules/projects/components/bits';
import { urls } from '@/modules/projects/lib/api';
import type { EntryDto, FileDto, ProjectRef, WrittenKind } from '@/modules/projects/lib/api-types';
import { isPicture, isViewable } from '@/modules/projects/lib/file-groups';
import { projectHref } from '@/modules/projects/lib/routes';

import { FileChip } from './file-chip';

const WRITTEN_ICONS: Record<WrittenKind, LucideIcon> = { NOTE: PenLine, DECISION: Signpost, PROBLEM: TriangleAlert };

const strong = (chunks: ReactNode) => <b className="font-semibold text-ink">{chunks}</b>;

interface EntryViewProps {
  entry: EntryDto;
  /** Named on the entry, in a list across projects. */
  project?: ProjectRef;
  /** A picture of the entry was clicked. */
  onPicture?(file: FileDto, pictures: FileDto[]): void;
  /** What can be done with it, for the entries a person wrote. */
  actions?: MenuAction[];
}

/** A line of a project's log: what was written, with its pictures and files, or what the app noted. */
export function EntryView({ entry, project, onPicture, actions }: EntryViewProps) {
  const t = useTranslations('projects');
  const format = useFormat();

  if (entry.kind !== 'NOTE' && entry.kind !== 'DECISION' && entry.kind !== 'PROBLEM') {
    const lines: Record<Exclude<EntryDto['kind'], WrittenKind>, { Icon: LucideIcon; text: ReactNode }> = {
      STAGE: {
        Icon: entry.stage === 'DONE' ? CircleCheck : ArrowRight,
        text: t.rich('log.auto.stage', { stage: entry.stage ? t(`stages.${entry.stage}`) : '', b: strong }),
      },
      RELEASE: { Icon: Tag, text: t.rich('log.auto.release', { name: entry.text, b: strong }) },
      MILESTONE: { Icon: Flag, text: t.rich('log.auto.milestone', { name: entry.text, b: strong }) },
      HOLD: { Icon: Pause, text: entry.text ? t.rich('log.auto.hold', { reason: entry.text, b: strong }) : t('log.auto.holdPlain') },
      RESUME: { Icon: Play, text: t('log.auto.resume') },
    };
    const { Icon, text } = lines[entry.kind];
    return (
      <div className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-3">
        <span className="relative z-[1] mx-1 flex size-6 items-center justify-center rounded-full border border-line bg-card text-ink-muted shadow-xs">
          <Icon size={13} aria-hidden="true" />
        </span>
        <p className="min-w-0 text-sm text-ink-muted">
          {project ? (
            <>
              <Link href={projectHref(project.id)} className="font-semibold text-ink hover:underline">
                {project.name}
              </Link>
              {' · '}
            </>
          ) : null}
          {text}
          <time className="ml-2 text-xs whitespace-nowrap tabular-nums">{format.day(entry.day)}</time>
        </p>
      </div>
    );
  }

  const Icon = WRITTEN_ICONS[entry.kind];
  const pictures = entry.files.filter(isPicture);
  const others = entry.files.filter(file => !isPicture(file));
  // What the viewer pages through from this entry: its pictures, its videos and its sounds.
  const viewable = entry.files.filter(isViewable);

  return (
    <article className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3">
      <span
        className={cn(
          'relative z-[1] flex size-8 items-center justify-center rounded-full border border-line bg-card shadow-xs',
          entry.kind === 'PROBLEM' ? 'text-danger' : entry.kind === 'DECISION' ? 'text-accent' : 'text-ink-muted',
        )}
      >
        <Icon size={15} aria-hidden="true" />
      </span>
      <div className="min-w-0 rounded-xl border border-line bg-card px-3.5 pt-3 pb-3.5 shadow-xs">
        <div className="mb-1.5 flex min-h-6 flex-wrap items-center gap-2 text-xs text-ink-muted">
          {project ? (
            <Link
              href={projectHref(project.id)}
              className="mr-0.5 -ml-0.5 flex items-center gap-1.5 rounded-md py-0.5 pr-1.5 pl-0.5 text-[13px] font-semibold text-ink transition-colors hover:bg-muted focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <Thumb project={project} size="xs" />
              {project.name}
            </Link>
          ) : null}
          {entry.kind === 'NOTE' ? (
            <Badge tone="neutral" className="border-0 bg-muted">
              {t('log.kinds.NOTE')}
            </Badge>
          ) : (
            <Badge tone={entry.kind === 'PROBLEM' ? 'danger' : 'accent'}>{t(`log.kinds.${entry.kind}`)}</Badge>
          )}
          {entry.solved ? (
            <Badge tone="success">
              <Check size={12} strokeWidth={2.75} aria-hidden="true" />
              {t('log.solved')}
            </Badge>
          ) : null}
          <time className="font-medium tabular-nums">{format.day(entry.day)}</time>
          {actions?.length ? (
            <span className="-my-1 -mr-1.5 ml-auto">
              <ActionMenu label={t('log.actions')} actions={actions} triggerClassName="size-8">
                <MoreHorizontal size={16} aria-hidden="true" />
              </ActionMenu>
            </span>
          ) : null}
        </div>

        {entry.text ? <Markdown className="project-prose text-[15px] leading-relaxed text-ink">{entry.text}</Markdown> : null}

        {pictures.length > 0 ? (
          <div className={cn('mt-2.5 grid gap-2', pictures.length === 1 ? 'max-w-[17.5rem] grid-cols-1' : 'grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))]')}>
            {pictures.map(file => (
              <button
                key={file.id}
                type="button"
                onClick={() => onPicture?.(file, viewable)}
                aria-label={file.name}
                title={file.name}
                className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted ring-1 ring-black/10 transition-opacity ring-inset hover:opacity-90 focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/40 dark:ring-white/10"
              >
                <img src={urls.thumb(file.id)} alt="" loading="lazy" decoding="async" draggable={false} className={cn('size-full', pictureFit(file))} />
              </button>
            ))}
          </div>
        ) : null}

        {others.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {others.map(file => (
              <FileChip key={file.id} file={file} onOpen={onPicture && isViewable(file) ? () => onPicture(file, viewable) : undefined} />
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** Entries one under another, joined by the line of a timeline. */
export function Feed({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('relative flex flex-col gap-3.5 before:absolute before:top-2.5 before:bottom-2.5 before:left-[15px] before:w-0.5 before:bg-line', className)}>
      {children}
    </div>
  );
}
