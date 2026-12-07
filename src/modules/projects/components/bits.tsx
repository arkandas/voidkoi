'use client';

import { Check, CircuitBoard, CodeXml, Cpu, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { PlayBadge } from '@/components/media/play-badge';
import { Badge, FileIcon, kindColor } from '@/components/ui';
import { cn } from '@/lib/cn';
import { fileKind, typeFor } from '@/lib/file-types';
import { useProjects } from '@/modules/projects/components/projects-context';
import { urls } from '@/modules/projects/lib/api';
import { STAGES, type Day, type FileDto, type Kind, type ProjectRef, type Stage } from '@/modules/projects/lib/api-types';
import { hasMiniature, isDrawing, isVideo } from '@/modules/projects/lib/file-groups';
import { formatDay } from '@/modules/projects/lib/format';
import { formatLineTotal, formatMoney, formatUnitPrice } from '@/modules/projects/lib/money';
import { stageIndex } from '@/modules/projects/lib/stages';

export const KIND_ICONS: Record<Kind, LucideIcon> = { HARDWARE: CircuitBoard, FIRMWARE: Cpu, SOFTWARE: CodeXml };

/** How days and money read for this reader: in their language and the account's currency. */
export function useFormat() {
  const locale = useLocale();
  const { currency } = useProjects();
  return useMemo(
    () => ({
      day: (day: Day) => formatDay(day, locale),
      money: (amount: number) => formatMoney(amount, currency, locale),
      unitPrice: (amount: number) => formatUnitPrice(amount, currency, locale),
      lineTotal: (amount: number) => formatLineTotal(amount, currency, locale),
    }),
    [locale, currency],
  );
}

/**
 * Where a project is: five marks, filled up to its stage, then the stage's
 * name. Done is a green tick. On hold, the marks go grey and the chip says so.
 */
export function StageChip({ stage, hold = false, className }: { stage: Stage; hold?: boolean; className?: string }) {
  const t = useTranslations('projects.stages');
  if (stage === 'DONE') {
    return (
      <Badge tone="success" className={className}>
        <Check size={12} strokeWidth={2.75} aria-hidden="true" />
        {t('DONE')}
      </Badge>
    );
  }
  const at = stageIndex(stage);
  return (
    <Badge tone="neutral" className={cn('gap-1.5 bg-card/90', className)}>
      <span aria-hidden="true" className="flex gap-0.5">
        {STAGES.map((other, index) => (
          <span key={other} className={cn('h-2.5 w-1 rounded-[1.5px]', index > at ? 'bg-line-strong' : hold ? 'bg-ink-faint' : 'bg-accent')} />
        ))}
      </span>
      {hold ? t('onHold', { stage: t(stage) }) : t(stage)}
    </Badge>
  );
}

/** How much of something is done or spent, as a bar. One that has gone past its end is full and red. */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const part = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  return (
    <span aria-hidden="true" className={cn('block h-1.5 min-w-4 flex-1 overflow-hidden rounded-full bg-muted', className)}>
      <span
        className={cn('block h-full rounded-full transition-[width] duration-300', value > 1 ? 'bg-danger' : 'bg-accent')}
        style={{ width: `${Math.round(part * 100)}%` }}
      />
    </span>
  );
}

/** What a project is made of, as small icons: a board, a chip, code. */
export function KindIcons({ kinds, size = 14, className }: { kinds: readonly Kind[]; size?: number; className?: string }) {
  const t = useTranslations('projects.kinds');
  return (
    <span className={cn('flex shrink-0 items-center gap-1.5 text-ink-faint', className)}>
      {kinds.map(kind => {
        const Icon = KIND_ICONS[kind];
        return (
          <span key={kind} title={t(kind)}>
            <Icon size={size} aria-label={t(kind)} />
          </span>
        );
      })}
    </span>
  );
}

/** How a file's small picture sits in its box: a photo fills it, and a drawing shows whole on white, a little in from the edge. */
export function pictureFit(file: Pick<FileDto, 'mime'>): string {
  return isDrawing(file) ? 'bg-white object-contain p-1' : 'object-cover';
}

const THUMB_SIZES = { xs: 'size-[22px] rounded-md', sm: 'size-7 rounded-lg', md: 'size-10 rounded-xl' } as const;
const THUMB_ICONS = { xs: 13, sm: 15, md: 20 } as const;

/** A project's picture as a small square, or the icon of what it is made of when it has none. */
export function Thumb({ project, size = 'md', className }: { project: Pick<ProjectRef, 'cover' | 'kinds'>; size?: keyof typeof THUMB_SIZES; className?: string }) {
  const Icon = KIND_ICONS[project.kinds[0] ?? 'HARDWARE'];
  return (
    <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-muted text-ink-muted', THUMB_SIZES[size], className)}>
      {project.cover ? (
        <img src={urls.thumb(project.cover.id)} alt="" loading="lazy" decoding="async" draggable={false} className={cn('size-full', pictureFit(project.cover))} />
      ) : (
        <Icon size={THUMB_ICONS[size]} />
      )}
    </span>
  );
}

/** A project's picture filling its box, or a tinted ground with its icon. */
export function Cover({ project, className }: { project: Pick<ProjectRef, 'cover' | 'kinds'>; className?: string }) {
  const Icon = KIND_ICONS[project.kinds[0] ?? 'HARDWARE'];
  return project.cover ? (
    <img src={urls.thumb(project.cover.id)} alt="" loading="lazy" decoding="async" draggable={false} className={cn('size-full', pictureFit(project.cover), className)} />
  ) : (
    <span aria-hidden="true" className={cn('flex size-full items-center justify-center bg-accent-soft text-accent', className)}>
      <Icon size={28} />
    </span>
  );
}

/** A name on one line. When it doesn't fit, its middle goes and the extension stays, in its type's colour. */
export function FileName({ name, className }: { name: string; className?: string }) {
  const dot = name.lastIndexOf('.');
  const cut = dot > 0 && dot < name.length - 1 ? dot : name.length;
  const color = kindColor(fileKind(typeFor(name, null), name));
  return (
    <span className={cn('flex max-w-full min-w-0', className)} title={name}>
      <span className="min-w-0 truncate">{name.slice(0, cut)}</span>
      {cut < name.length ? <span className={cn('shrink-0 font-normal', color ?? 'opacity-65')}>{name.slice(cut)}</span> : null}
    </span>
  );
}

/** What a file shows of itself: its picture when it is one, a frame of it under a play mark when it is a video, its icon otherwise. Its box must be positioned. */
export function FilePicture({ file, iconSize = 36, className }: { file: FileDto; iconSize?: number; className?: string }) {
  if (hasMiniature(file)) {
    return (
      <>
        <img src={urls.thumb(file.id)} alt="" loading="lazy" decoding="async" draggable={false} className={cn('size-full', pictureFit(file), className)} />
        {isVideo(file) ? <PlayBadge large /> : null}
      </>
    );
  }
  return <FileIcon mime={file.mime} name={file.name} size={iconSize} className={kindColor(fileKind(file.mime, file.name)) ?? 'text-ink-muted'} />;
}
