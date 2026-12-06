'use client';

import { ImagePlus, Paperclip } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';

import { Button, IconButton, Segmented, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { filesOfDrop } from '@/lib/picked-files';
import { api } from '@/modules/projects/lib/api';
import { WRITTEN_KINDS, type FileDto, type WrittenKind } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';
import { LIMITS } from '@/modules/projects/lib/validate';

import { FileChip } from './file-chip';
import { useProject } from './project-context';

/** Where a new entry of the log is written: its words, its kind, and the pictures and files that go with it. */
export function Composer() {
  const t = useTranslations('projects.log');
  const { project, change, upload, uploading, takeWrite } = useProject();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<WrittenKind>('NOTE');
  const [attached, setAttached] = useState<FileDto[]>([]);
  const [posting, setPosting] = useState(false);
  const [dropping, setDropping] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const pictureInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // The header's button led here: the cursor goes straight to the field.
  useEffect(() => {
    if (takeWrite()) field.current?.focus();
  }, [takeWrite]);

  const attach = async (files: File[]): Promise<void> => {
    const room = LIMITS.attached - attached.length;
    if (files.length === 0 || room <= 0) return;
    const arrived = await upload(files.slice(0, room));
    setAttached(current => [...current, ...arrived]);
  };

  const remove = (file: FileDto): void => {
    setAttached(current => current.filter(other => other.id !== file.id));
    // It was only here for this entry, so it leaves the project too.
    void change(() => api.deleteFile(project.id, file.id), 'deleteFailed');
  };

  const post = async (): Promise<void> => {
    if (posting || uploading > 0 || (!text.trim() && attached.length === 0)) {
      field.current?.focus();
      return;
    }
    setPosting(true);
    const posted = await change(() => api.addEntry(project.id, { kind, text: text.trim(), day: today(), fileIds: attached.map(file => file.id) }));
    setPosting(false);
    if (posted) {
      setText('');
      setAttached([]);
    }
  };

  const onPaste = (event: ClipboardEvent): void => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    event.preventDefault();
    void attach(files);
  };

  const carriesFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer.types).includes('Files');

  return (
    <div
      onDragOver={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        setDropping(false);
        void filesOfDrop(event.dataTransfer).then(attach);
      }}
      className={cn(
        'rounded-xl border bg-raised shadow-xs transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15',
        dropping ? 'drop-target border-accent' : 'border-line-strong',
      )}
    >
      <textarea
        ref={field}
        id="project-entry"
        value={text}
        onChange={event => setText(event.target.value)}
        onPaste={onPaste}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void post();
        }}
        rows={2}
        maxLength={LIMITS.entry}
        placeholder={t('placeholder')}
        aria-label={t('add')}
        className="themed-scroll block min-h-[4.25rem] w-full resize-y border-0 bg-transparent px-3.5 pt-3 pb-1 text-base leading-normal text-ink outline-hidden placeholder:text-ink-faint sm:text-[15px]"
      />
      {attached.length > 0 || uploading > 0 ? (
        <div className="flex flex-wrap items-center gap-2 px-2.5 pb-1">
          {attached.map(file => (
            <FileChip key={file.id} file={file} onRemove={() => remove(file)} removeLabel={t('removeFile', { name: file.name })} />
          ))}
          {uploading > 0 ? <Spinner size={18} label={t('uploading')} /> : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 p-2">
        <Segmented ariaLabel={t('kind')} size="sm" value={kind} onChange={setKind} options={WRITTEN_KINDS.map(value => ({ value, label: t(`kinds.${value}`) }))} />
        <input
          ref={pictureInput}
          type="file"
          accept="image/*"
          multiple
          aria-label={t('addPicture')}
          className="sr-only"
          onChange={event => {
            void attach(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <input
          ref={fileInput}
          type="file"
          multiple
          aria-label={t('attachFile')}
          className="sr-only"
          onChange={event => {
            void attach(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <IconButton size="sm" label={t('addPicture')} icon={<ImagePlus size={17} />} onClick={() => pictureInput.current?.click()} />
        <IconButton size="sm" label={t('attachFile')} icon={<Paperclip size={17} />} onClick={() => fileInput.current?.click()} />
        <Button size="sm" onClick={() => void post()} disabled={posting || uploading > 0} className="ml-auto">
          {t('add')}
        </Button>
      </div>
    </div>
  );
}
