'use client';

import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { IconButton } from '@/components/ui';
import { urls } from '@/modules/projects/lib/api';
import type { FileDto } from '@/modules/projects/lib/api-types';

interface FileViewerProps {
  /** The pictures to page through. */
  files: FileDto[];
  /** Which one is open, or null while the viewer is closed. */
  index: number | null;
  onIndex(index: number): void;
  onClose(): void;
}

/** A picture over the whole page, on the dark stage, with the ones beside it an arrow away. */
export function FileViewer({ files, index, onIndex, onClose }: FileViewerProps) {
  const t = useTranslations('projects.files');
  const tCommon = useTranslations('common');
  const closeRef = useRef<HTMLButtonElement>(null);
  const file = index === null ? null : (files[index] ?? null);
  const count = files.length;

  useEffect(() => {
    if (index === null) return;
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      } else if (event.key === 'ArrowLeft' && count > 1) onIndex((index - 1 + count) % count);
      else if (event.key === 'ArrowRight' && count > 1) onIndex((index + 1) % count);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      before?.focus();
    };
  }, [index, count, onIndex, onClose]);

  if (!file || index === null) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={file.name} onClick={onClose} className="fixed inset-0 z-50 flex flex-col bg-stage/95 text-stage-ink backdrop-blur-sm">
      <div className="scrim-top flex shrink-0 items-center gap-2 p-3" onClick={event => event.stopPropagation()}>
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">{file.name}</p>
        <a
          href={urls.fileDownload(file.id)}
          aria-label={t('download')}
          title={t('download')}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-stage-ink backdrop-blur-sm transition-colors hover:bg-white/25 focus:outline-hidden focus-visible:ring-4 focus-visible:ring-white/30"
        >
          <Download size={18} aria-hidden="true" />
        </a>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={tCommon('close')}
          title={tCommon('close')}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-stage-ink backdrop-blur-sm transition-colors hover:bg-white/25 focus:outline-hidden focus-visible:ring-4 focus-visible:ring-white/30"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-4 sm:px-16">
        <img
          key={file.id}
          src={urls.file(file.id)}
          alt={file.name}
          onClick={event => event.stopPropagation()}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
        {count > 1 ? (
          <>
            <IconButton
              variant="stage"
              size="lg"
              label={t('previous')}
              icon={<ChevronLeft size={22} />}
              onClick={event => {
                event.stopPropagation();
                onIndex((index - 1 + count) % count);
              }}
              className="absolute top-1/2 left-3 -translate-y-1/2"
            />
            <IconButton
              variant="stage"
              size="lg"
              label={t('next')}
              icon={<ChevronRight size={22} />}
              onClick={event => {
                event.stopPropagation();
                onIndex((index + 1) % count);
              }}
              className="absolute top-1/2 right-3 -translate-y-1/2"
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
