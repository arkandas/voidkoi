'use client';

import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { SoundPlayer } from '@/components/media/sound-player';
import { VideoPlayer } from '@/components/media/video-player';
import { IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { urls } from '@/modules/projects/lib/api';
import type { FileDto } from '@/modules/projects/lib/api-types';
import { isAudio, isDrawing, isVideo } from '@/modules/projects/lib/file-groups';

interface FileViewerProps {
  /** The pictures, videos and sounds to page through. */
  files: FileDto[];
  /** Which one is open, or null while the viewer is closed. */
  index: number | null;
  onIndex(index: number): void;
  onClose(): void;
}

/**
 * A picture, a video or a sound over the whole page, on the dark stage, with
 * the ones beside it an arrow away. A photo is never shown larger than it is,
 * and one no browser shows as it is, like a photo from an iPhone, shows as the
 * copy the server keeps of it. A drawing that scales, an SVG, grows to what the
 * stage takes and stands on white, since most are drawn for a white page. A
 * video or a sound plays in the suite's players, which keep the arrow keys.
 */
export function FileViewer({ files, index, onIndex, onClose }: FileViewerProps) {
  const t = useTranslations('projects.files');
  const tCommon = useTranslations('common');
  const closeRef = useRef<HTMLButtonElement>(null);
  const file = index === null ? null : (files[index] ?? null);
  const count = files.length;
  // The shape of the drawing that is open, known once it has loaded.
  const [shape, setShape] = useState<{ id: number; ratio: number } | null>(null);
  const video = file ? isVideo(file) : false;
  const sound = file ? isAudio(file) : false;

  useEffect(() => {
    if (index === null) return;
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      } else if (video || sound) {
        // The arrows are the player's: they move through what plays.
      } else if (event.key === 'ArrowLeft' && count > 1) onIndex((index - 1 + count) % count);
      else if (event.key === 'ArrowRight' && count > 1) onIndex((index + 1) % count);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      before?.focus();
    };
  }, [index, count, video, sound, onIndex, onClose]);

  if (!file || index === null) return null;
  const drawing = isDrawing(file);
  const ratio = drawing && shape?.id === file.id ? shape.ratio : null;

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
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-4 [container-type:size] sm:px-16">
        {video ? (
          // A click on the player is the player's. One beside it still closes the viewer.
          <div className="size-full" onClick={event => (event.target as HTMLElement).closest('[data-player]') && event.stopPropagation()}>
            <VideoPlayer
              key={file.id}
              source={{
                mime: file.mime,
                content: urls.file(file.id),
                download: urls.fileDownload(file.id),
                media: urls.media(file.id),
                stream: start => urls.stream(file.id, start),
                poster: file.thumbnail ? urls.thumb(file.id) : undefined,
              }}
            />
          </div>
        ) : sound ? (
          <div className="flex size-full items-center justify-center" onClick={event => (event.target as HTMLElement).closest('[data-player]') && event.stopPropagation()}>
            <SoundPlayer
              key={file.id}
              source={{
                name: file.name,
                mime: file.mime,
                content: urls.file(file.id),
                download: urls.fileDownload(file.id),
                media: urls.media(file.id),
                stream: start => urls.stream(file.id, start),
              }}
            />
          </div>
        ) : (
          <img
            key={file.id}
            src={file.preview ? urls.preview(file.id) : urls.file(file.id)}
            alt={file.name}
            onClick={event => event.stopPropagation()}
            onLoad={
              drawing
                ? event => {
                    const { naturalWidth, naturalHeight } = event.currentTarget;
                    if (naturalWidth > 0 && naturalHeight > 0) setShape({ id: file.id, ratio: naturalWidth / naturalHeight });
                  }
                : undefined
            }
            // As large as the stage takes at the drawing's own shape, so its white ground ends where it does.
            style={ratio ? { aspectRatio: ratio, width: `min(100cqw, ${ratio} * 100cqh)` } : undefined}
            className={cn('rounded-lg object-contain', drawing ? (ratio ? 'bg-white' : 'h-full w-auto max-w-full') : 'max-h-full max-w-full')}
          />
        )}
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
