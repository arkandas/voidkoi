import { PlayBadge } from '@/components/media/play-badge';
import { FileIcon, kindColor } from '@/components/ui/file-icon';
import { cn } from '@/lib/cn';
import { fileKind, isDrawing, type FileKind } from '@/lib/file-types';

export { FileIcon, kindColor, PlayBadge };

/** Thumbnails that are pages, shown from the top: PDFs and text. */
export function isPage(kind: FileKind): boolean {
  return kind === 'pdf' || kind === 'text' || kind === 'code';
}

/** How a file's picture sits in its box: a photo fills it, a page shows from its top, and a drawing that scales shows whole on white. */
export function pictureFit(mime: string | null, name: string): string {
  if (isDrawing(mime)) return 'bg-white object-contain p-0.5';
  return cn('object-cover', isPage(fileKind(mime, name)) && 'object-left-top');
}

/** The square a file's icon sits on: the accent for folders, quieter for files. */
export function FileTile({
  kind,
  mime,
  name,
  thumbnail,
  className,
}: {
  kind: 'folder' | 'file';
  mime: string | null;
  name: string;
  /** A picture to show instead of the icon. */
  thumbnail?: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl',
        kind === 'folder' ? 'bg-accent-soft text-accent' : cn('bg-muted', kindColor(fileKind(mime, name)) ?? 'text-ink-muted'),
        thumbnail && "after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:ring-1 after:ring-black/10 after:ring-inset after:content-[''] dark:after:ring-white/10",
        className,
      )}
    >
      {thumbnail ? (
        <>
          <img
            src={thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={cn('size-full', pictureFit(mime, name))}
          />
          {kind === 'file' && fileKind(mime, name) === 'video' ? <PlayBadge /> : null}
        </>
      ) : (
        <FileIcon kind={kind} mime={mime} name={name} />
      )}
    </span>
  );
}
