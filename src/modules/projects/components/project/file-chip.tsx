'use client';

import { X } from 'lucide-react';
import { useLocale } from 'next-intl';

import { FileIcon, kindColor } from '@/components/ui';
import { cn } from '@/lib/cn';
import { fileKind } from '@/lib/file-types';
import { formatBytes } from '@/lib/format';
import { pictureFit } from '@/modules/projects/components/bits';
import { urls } from '@/modules/projects/lib/api';
import type { FileDto } from '@/modules/projects/lib/api-types';
import { hasMiniature } from '@/modules/projects/lib/file-groups';

/**
 * A file named in a line: its icon, its name and its size. It opens the file,
 * through `onOpen` when the page has its own way to show it. With `onRemove`
 * it is something still being attached, with a way to take it off again.
 */
export function FileChip({ file, onRemove, removeLabel, onOpen }: { file: FileDto; onRemove?(): void; removeLabel?: string; onOpen?(): void }) {
  const locale = useLocale();
  const body = (
    <>
      {hasMiniature(file) ? (
        <img src={urls.thumb(file.id)} alt="" className={cn('-ml-1 size-[22px] shrink-0 rounded-[5px]', pictureFit(file))} />
      ) : (
        <FileIcon mime={file.mime} name={file.name} size={15} className={kindColor(fileKind(file.mime, file.name)) ?? 'text-ink-muted'} />
      )}
      <span className="min-w-0 truncate">{file.name}</span>
      <span className="shrink-0 text-xs font-normal text-ink-muted tabular-nums">{formatBytes(file.size, locale)}</span>
    </>
  );
  const shape = 'inline-flex h-8 max-w-full items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[13px] font-medium text-ink';

  if (onRemove) {
    return (
      <span className={shape}>
        {body}
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          title={removeLabel}
          className="-mr-1.5 flex size-[22px] shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </span>
    );
  }
  const link = 'transition-colors hover:border-line-strong focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25';
  if (onOpen) {
    return (
      <button type="button" onClick={onOpen} className={cn(shape, link, 'cursor-pointer')}>
        {body}
      </button>
    );
  }
  return (
    <a
      href={urls.file(file.id)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(shape, link)}
    >
      {body}
    </a>
  );
}
