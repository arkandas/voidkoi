'use client';

import type { EditorView } from '@codemirror/view';
import {
  AlertTriangle,
  Bold,
  Check,
  ClipboardCopy,
  Code,
  Columns2,
  Download,
  Eye,
  Heading2,
  ImagePlus,
  Images,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  PenLine,
  Quote,
  Share,
  SquareCode,
  Table,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useDeferredValue, useEffect, useRef, useState, type ChangeEvent } from 'react';

import { ActionMenu, Modal, Segmented, Spinner, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useApiError } from '@/lib/use-api-error';
import { useStoredState } from '@/lib/use-stored-state';
import { pictureFit } from '@/modules/projects/components/bits';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { api, download, urls } from '@/modules/projects/lib/api';
import type { FileDto } from '@/modules/projects/lib/api-types';
import { exportArticle, wordCount } from '@/modules/projects/lib/article';
import { codeBlock, cycleHeading, fileMarkdown, insertBlock, link, run, table, toggleLinePrefix, toggleWrap } from '@/modules/projects/lib/editor-commands';
import { isPicture } from '@/modules/projects/lib/file-groups';
import { LIMITS } from '@/modules/projects/lib/validate';

import { ArticleEditor } from './article-editor';
import { ArticleView } from './article-view';
import { useProject } from './project-context';

/** A pause in typing this long saves the article. */
const SAVE_DELAY_MS = 800;

const MODES = ['write', 'split', 'preview'] as const;
type Mode = (typeof MODES)[number];
const MODE_ICONS: Record<Mode, LucideIcon> = { write: PenLine, split: Columns2, preview: Eye };

type ToolId = 'heading' | 'bold' | 'italic' | 'code' | 'link' | 'bullets' | 'numbers' | 'quote' | 'codeBlock' | 'table' | 'upload' | 'pictures' | 'rule';

/** The toolbar's buttons, in groups. */
const TOOLS: Array<Array<{ id: ToolId; icon: LucideIcon }>> = [
  [
    { id: 'heading', icon: Heading2 },
    { id: 'bold', icon: Bold },
    { id: 'italic', icon: Italic },
    { id: 'code', icon: Code },
    { id: 'link', icon: Link2 },
  ],
  [
    { id: 'bullets', icon: List },
    { id: 'numbers', icon: ListOrdered },
    { id: 'quote', icon: Quote },
  ],
  [
    { id: 'codeBlock', icon: SquareCode },
    { id: 'table', icon: Table },
    { id: 'upload', icon: ImagePlus },
    { id: 'pictures', icon: Images },
    { id: 'rule', icon: Minus },
  ],
];

type SaveState = 'saved' | 'saving' | 'error';

interface Text {
  title: string;
  content: string;
}

/** The project's pictures, to put one that is already there into the article. */
function PicturePicker({ open, pictures, onClose, onPick }: { open: boolean; pictures: FileDto[]; onClose(): void; onPick(file: FileDto): void }) {
  const t = useTranslations('projects.article');
  return (
    <Modal open={open} size="lg" label={t('tools.pictures')} title={t('tools.pictures')} onClose={onClose}>
      {pictures.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2.5">
          {pictures.map(file => (
            <li key={file.id}>
              <button
                type="button"
                onClick={() => onPick(file)}
                title={file.name}
                className="block w-full overflow-hidden rounded-xl border border-line bg-card text-left transition-colors hover:border-accent focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                <span className="block aspect-[4/3] bg-muted">
                  <img src={urls.thumb(file.id)} alt="" loading="lazy" className={cn('size-full', pictureFit(file))} />
                </span>
                <span className="block truncate px-2 py-1.5 text-xs font-medium text-ink">{file.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-ink-muted">{t('noPictures')}</p>
      )}
    </Modal>
  );
}

/** The long write-up of a project: written in Markdown beside how it will read, and taken out as a file for somewhere else. */
export function Article() {
  const t = useTranslations('projects.article');
  const toast = useToast();
  const apiError = useApiError();
  const { project, upload, uploading } = useProject();
  const [initial, setInitial] = useState<Text | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState<Text>({ title: '', content: '' });
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [mode, setMode] = useStoredState<Mode>('voidkoi-projects-article-mode', 'split', MODES);
  const [picking, setPicking] = useState(false);
  const view = useRef<EditorView | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const shown = useDeferredValue(text);

  // What was typed last, and what the server has: a save sends the first while they differ.
  const latest = useRef<Text>({ title: '', content: '' });
  const stored = useRef<Text>({ title: '', content: '' });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef<Promise<void> | null>(null);
  const projectId = project.id;

  useEffect(() => {
    let current = true;
    api.article(projectId).then(
      loaded => {
        if (!current) return;
        const start = { title: loaded.title, content: loaded.content };
        latest.current = start;
        stored.current = start;
        setText(start);
        setInitial(start);
        setFailed(null);
      },
      error => {
        if (current) setFailed(apiError(error, 'loadFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [projectId, attempt, apiError]);

  /** Sends what was typed, one save at a time: what is typed during a save goes with the next. */
  const save = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    while (saving.current) await saving.current;
    const sending = latest.current;
    const same = (a: Text, b: Text) => a.title === b.title && a.content === b.content;
    if (same(sending, stored.current)) {
      setSaveState('saved');
      return;
    }
    setSaveState('saving');
    let saved = true;
    saving.current = api.saveArticle(projectId, sending).then(
      () => {
        stored.current = sending;
      },
      () => {
        saved = false;
      },
    );
    await saving.current;
    saving.current = null;
    setSaveState(!saved ? 'error' : same(latest.current, stored.current) ? 'saved' : 'saving');
  }, [projectId]);

  const change = useCallback(
    (changes: Partial<Text>): void => {
      latest.current = { ...latest.current, ...changes };
      setText(latest.current);
      setSaveState('saving');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
    },
    [save],
  );

  // Leaving the page sends what is still waiting for its pause.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const pending = latest.current;
      if (pending.title !== stored.current.title || pending.content !== stored.current.content) {
        void api.saveArticle(projectId, pending).catch(() => {});
      }
    },
    [projectId],
  );

  /** Puts files of the project into the text, each on a line of its own, where they were dropped or at the cursor. */
  const place = (files: FileDto[], at: number | null): void => {
    if (files.length === 0) return;
    const block = files.map(file => fileMarkdown(file, file.preview ? urls.preview(file.id) : urls.file(file.id))).join('\n\n');
    run(view.current, state => insertBlock(state, block, { at }));
  };

  const onFiles = (files: File[], at: number | null): void => {
    void upload(files).then(arrived => place(arrived, at));
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>): void => {
    onFiles(Array.from(event.target.files ?? []), null);
    event.target.value = '';
  };

  const applyTool = (id: ToolId): void => {
    const editor = view.current;
    const actions: Record<ToolId, () => void> = {
      heading: () => run(editor, cycleHeading),
      bold: () => run(editor, state => toggleWrap(state, '**')),
      italic: () => run(editor, state => toggleWrap(state, '_')),
      code: () => run(editor, state => toggleWrap(state, '`')),
      link: () => run(editor, state => link(state, t('linkText'))),
      bullets: () => run(editor, state => toggleLinePrefix(state, '- ')),
      numbers: () => run(editor, state => toggleLinePrefix(state, '1. ')),
      quote: () => run(editor, state => toggleLinePrefix(state, '> ')),
      codeBlock: () => run(editor, codeBlock),
      table: () => run(editor, state => insertBlock(state, table(t('tableColumn'), t('tableCell')))),
      upload: () => fileInput.current?.click(),
      pictures: () => setPicking(true),
      rule: () => run(editor, state => insertBlock(state, '---')),
    };
    actions[id]();
  };

  const copy = async (): Promise<void> => {
    const { markdown } = exportArticle(text.title || project.name, text.content, project.files);
    try {
      await navigator.clipboard.writeText(markdown);
      toast.show(t('copied'), 'success');
    } catch {
      toast.show(t('copyFailed'), 'error');
    }
  };

  const downloadZip = async (): Promise<void> => {
    await save();
    download(urls.articleExport(project.id));
  };

  if (failed && !initial) return <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} className="flex-1" />;
  if (!initial) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const words = wordCount(shown.content);
  const status =
    saveState === 'saved' ? (
      <span className="flex items-center gap-1.5">
        <Check size={14} aria-hidden="true" />
        {t('saved')}
      </span>
    ) : saveState === 'saving' ? (
      <span className="flex items-center gap-1.5">
        <Loader2 size={14} aria-hidden="true" className="animate-spin" />
        {t('saving')}
      </span>
    ) : (
      <button type="button" onClick={() => void save()} className="flex items-center gap-1.5 rounded-md font-semibold text-danger hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-danger/40">
        <AlertTriangle size={14} aria-hidden="true" />
        {t('saveFailed')}
      </button>
    );

  const toolButton =
    'flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-line-strong sm:size-8';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-3 py-1.5 sm:px-4 lg:px-5">
        <div role="toolbar" aria-label={t('toolbar')} className={cn('scrollbar-hidden -ml-1.5 flex min-w-0 items-center overflow-x-auto', mode === 'preview' && 'invisible')}>
          {TOOLS.map((group, index) => (
            <div key={index} className={cn('flex items-center', index > 0 && 'ml-1.5 border-l border-line pl-1.5')}>
              {group.map(({ id, icon: Icon }) => (
                <button key={id} type="button" onClick={() => applyTool(id)} aria-label={t(`tools.${id}`)} title={t(`tools.${id}`)} className={toolButton}>
                  {id === 'upload' && uploading > 0 ? <Loader2 size={17} aria-hidden="true" className="animate-spin" /> : <Icon size={17} aria-hidden="true" />}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <p role="status" className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
            {status}
            <span aria-hidden="true">·</span>
            {t('words', { count: words })}
          </p>
          <Segmented ariaLabel={t('mode')} iconOnly value={mode} onChange={setMode} options={MODES.map(value => ({ value, label: t(`modes.${value}`), icon: MODE_ICONS[value] }))} />
          <ActionMenu
            label={t('export')}
            triggerClassName="h-9 gap-1.5 border border-line-strong bg-surface px-3 text-sm font-semibold text-ink sm:h-8"
            actions={[
              { label: t('download'), icon: Download, onSelect: () => void downloadZip() },
              { label: t('copy'), icon: ClipboardCopy, onSelect: () => void copy() },
            ]}
          >
            <Share size={15} aria-hidden="true" />
            <span className="hidden sm:inline">{t('export')}</span>
          </ActionMenu>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className={cn('themed-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain', mode === 'preview' && 'hidden')}>
          <div className="mx-auto w-full max-w-3xl px-4 pt-5 sm:px-6 lg:px-8">
            <input
              value={text.title}
              onChange={event => change({ title: event.target.value })}
              maxLength={LIMITS.articleTitle}
              placeholder={project.name}
              aria-label={t('title')}
              className="mb-3 w-full bg-transparent text-2xl leading-tight font-bold tracking-tight text-ink outline-hidden placeholder:text-ink-faint"
            />
            <ArticleEditor
              initial={initial.content}
              onChange={content => change({ content })}
              onFiles={onFiles}
              onSave={() => void save()}
              onReady={editor => {
                view.current = editor;
              }}
              placeholder={t('placeholder')}
              linkPlaceholder={t('linkText')}
              label={t('label')}
            />
          </div>
        </div>
        <div
          className={cn(
            'themed-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain',
            mode === 'write' && 'hidden',
            mode === 'split' && 'hidden border-l border-line lg:block',
          )}
        >
          <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:px-6 lg:px-8">
            {shown.title || shown.content.trim() ? (
              <ArticleView title={shown.title || project.name} content={shown.content} />
            ) : (
              <p className="py-10 text-center text-ink-muted">{t('empty')}</p>
            )}
          </div>
        </div>
      </div>

      <input ref={fileInput} type="file" multiple accept="image/*,video/*" aria-label={t('tools.upload')} className="sr-only" onChange={onPick} />
      <PicturePicker
        open={picking}
        pictures={project.files.filter(isPicture)}
        onClose={() => setPicking(false)}
        onPick={file => {
          setPicking(false);
          place([file], null);
        }}
      />
    </div>
  );
}
