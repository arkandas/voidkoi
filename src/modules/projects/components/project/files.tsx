'use client';

import { ChevronDown, ChevronRight, Download, ExternalLink, FolderInput, FolderOpen, FolderPlus, FolderUp, Image as ImageIcon, ImageOff, MoreHorizontal, Pencil, Trash, Upload } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';

import { ActionMenu, Button, Confirm, EmptyState, IconButton, Input, Modal, Spinner, type MenuAction } from '@/components/ui';
import { FileIcon } from '@/components/ui/file-icon';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';
import { entriesOf, fromEntries, fromFileList, type Picked } from '@/lib/picked-files';
import type { Target } from '@/lib/upload/engine';
import { FileName, FilePicture } from '@/modules/projects/components/bits';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';
import { api, download, urls } from '@/modules/projects/lib/api';
import type { FileDto, FolderDto } from '@/modules/projects/lib/api-types';
import { FILE_GROUPS, fileGroup, isPicture, isViewable } from '@/modules/projects/lib/file-groups';
import { inTreeOrder, pathTo, withDescendants } from '@/modules/projects/lib/folder-tree';

import { FileViewer } from './file-viewer';
import { useProject } from './project-context';
import { SectionBody } from './section';

/** What a name is being typed for: a new folder, or a file or folder that gets another one. */
type Naming = { kind: 'new' } | { kind: 'file'; file: FileDto } | { kind: 'folder'; folder: FolderDto };

/** A file or a folder on its way to another folder. */
interface Moving {
  kind: 'file' | 'folder';
  id: number;
  name: string;
  /** The folder it is in now. Null at the top of the project's files. */
  from: number | null;
}

function NameDialog({ naming, onClose, onSave }: { naming: Naming | null; onClose(): void; onSave(name: string): Promise<boolean> }) {
  const t = useTranslations('projects.files');
  const tCommon = useTranslations('common');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<Naming | null>(null);
  const field = useFocusOnOpen<HTMLInputElement>(naming !== null);
  const before = naming?.kind === 'file' ? naming.file.name : naming?.kind === 'folder' ? naming.folder.name : '';

  if (shown !== naming) {
    setShown(naming);
    if (naming) setName(before);
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    const saved = (naming?.kind !== 'new' && name.trim() === before) || (await onSave(name.trim()));
    setSaving(false);
    if (saved) onClose();
  };

  const title = naming?.kind === 'new' || (naming === null && shown?.kind === 'new') ? t('newFolder') : t('rename');

  return (
    <Modal open={naming !== null} label={title} title={title} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={field} label={t('name')} value={name} onChange={event => setName(event.target.value)} maxLength={255} spellCheck={false} required />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!name.trim() || saving} className="w-full sm:w-auto">
            {title}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Where a file or a folder goes: the top of the project's files, or any folder but the one being moved and what is inside it. */
function MoveDialog({ moving, folders, onClose, onMove }: { moving: Moving | null; folders: FolderDto[]; onClose(): void; onMove(to: number | null): Promise<boolean> }) {
  const t = useTranslations('projects.files');
  const tCommon = useTranslations('common');
  const [to, setTo] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<Moving | null>(null);

  if (shown !== moving) {
    setShown(moving);
    if (moving) setTo(moving.from);
  }

  const subject = moving ?? shown;
  const barred = subject?.kind === 'folder' ? withDescendants(folders, subject.id) : new Set<number>();
  const places = [{ id: null as number | null, name: t('top'), depth: 0 }, ...inTreeOrder(folders).filter(({ folder }) => !barred.has(folder.id)).map(({ folder, depth }) => ({ id: folder.id as number | null, name: folder.name, depth: depth + 1 }))];
  const title = t('moveTitle', { name: subject?.name ?? '' });

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!moving || saving || to === moving.from) return;
    setSaving(true);
    const moved = await onMove(to);
    setSaving(false);
    if (moved) onClose();
  };

  return (
    <Modal open={moving !== null} label={title} title={title} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <ul role="radiogroup" aria-label={title} className="themed-scroll max-h-[50vh] overflow-y-auto rounded-xl border border-line bg-card p-1">
          {places.map(place => (
            <li key={place.id ?? 'top'}>
              <button
                type="button"
                role="radio"
                aria-checked={to === place.id}
                onClick={() => setTo(place.id)}
                style={{ paddingLeft: `${0.625 + place.depth * 1.25}rem` }}
                className={cn(
                  'flex min-h-10 w-full items-center gap-2.5 rounded-lg pr-3 text-left text-sm transition-colors focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
                  to === place.id ? 'bg-accent-soft font-semibold text-ink' : 'text-ink hover:bg-muted',
                )}
              >
                <FileIcon kind="folder" mime={null} name={place.name} size={18} className="text-accent" />
                <span className="min-w-0 truncate">{place.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={saving || to === subject?.from} className="w-full sm:w-auto">
            {t('move')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const carriesFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer.types).includes('Files');

const tile = 'flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-xs transition-colors hover:border-line-strong';
const tileFace = 'block focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:ring-inset';
const groupTitle = 'mb-3 flex items-center gap-2 text-[11px] font-semibold tracking-wider text-ink-faint uppercase';
const grid = 'grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3';
const crumb = 'min-w-0 truncate rounded-md px-1.5 py-1 transition-colors focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25';

/**
 * Everything kept with a project: photos, design files, documents and firmware,
 * in folders or at the top, each kind in its group. Files and whole folders go
 * up through the suite's upload engine, with their progress in its panel, and
 * a dropped folder keeps the folders inside it.
 */
export function Files() {
  const t = useTranslations('projects.files');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { project, change, uploads, uploading } = useProject();
  const [viewing, setViewing] = useState<number | null>(null);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [deleting, setDeleting] = useState<FileDto | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<FolderDto | null>(null);
  const [dropping, setDropping] = useState(false);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  // The folder the address names, or the top when it names none of this project's.
  const here = project.folders.find(folder => folder.id === Number(params.get('folder'))) ?? null;
  const hereId = here?.id ?? null;
  const trail = pathTo(project.folders, hereId);
  const folders = project.folders.filter(folder => folder.parentId === hereId);
  const files = project.files.filter(file => file.folderId === hereId);
  // What opens over the page: the pictures to look at and the videos to play.
  const viewable = files.filter(isViewable);
  const target: Target = { id: hereId, label: [project.name, ...trail.map(folder => folder.name)].join(' / ') };

  const open = (id: number | null): void => router.push(id === null ? pathname : `${pathname}?folder=${id}`);
  const itemsIn = (id: number): number => project.folders.filter(folder => folder.parentId === id).length + project.files.filter(file => file.folderId === id).length;
  const filesUnder = (id: number): number => {
    const inside = withDescendants(project.folders, id);
    return project.files.filter(file => file.folderId !== null && inside.has(file.folderId)).length;
  };

  /** Sends what was picked or dropped to the folder that is open. */
  const send = (picked: Picked): void => {
    if (picked.files.length > 0 || picked.dirs.length > 0) uploads.add(picked, target);
  };

  const onPicked = (event: ChangeEvent<HTMLInputElement>): void => {
    const list = event.target.files;
    if (list && list.length > 0) send(fromFileList(list));
    event.target.value = '';
  };

  const saveName = (name: string): Promise<boolean> => {
    if (naming?.kind === 'file') return change(() => api.renameFile(project.id, naming.file.id, name));
    if (naming?.kind === 'folder') return change(() => api.updateFolder(project.id, naming.folder.id, { name }));
    return change(() => api.addFolder(project.id, name, hereId));
  };

  const actionsFor = (file: FileDto): MenuAction[] => {
    const cover = project.cover?.id === file.id;
    return [
      { label: t('open'), icon: ExternalLink, onSelect: () => window.open(urls.file(file.id), '_blank', 'noopener'), hidden: isViewable(file) },
      { label: t('download'), icon: Download, onSelect: () => download(urls.fileDownload(file.id)) },
      {
        label: cover ? t('removeCover') : t('useAsCover'),
        icon: cover ? ImageOff : ImageIcon,
        onSelect: () => void change(() => api.update(project.id, { coverId: cover ? null : file.id })),
        hidden: !isPicture(file),
      },
      { label: t('rename'), icon: Pencil, onSelect: () => setNaming({ kind: 'file', file }) },
      { label: t('move'), icon: FolderInput, onSelect: () => setMoving({ kind: 'file', id: file.id, name: file.name, from: file.folderId }), hidden: project.folders.length === 0 },
      { label: t('delete'), icon: Trash, danger: true, onSelect: () => setDeleting(file) },
    ];
  };

  const folderActions = (folder: FolderDto): MenuAction[] => [
    { label: t('open'), icon: FolderOpen, onSelect: () => open(folder.id) },
    { label: t('download'), icon: Download, onSelect: () => download(urls.folder(project.id, folder.id)), hidden: filesUnder(folder.id) === 0 },
    { label: t('rename'), icon: Pencil, onSelect: () => setNaming({ kind: 'folder', folder }) },
    { label: t('move'), icon: FolderInput, onSelect: () => setMoving({ kind: 'folder', id: folder.id, name: folder.name, from: folder.parentId }), hidden: project.folders.length < 2 },
    { label: t('delete'), icon: Trash, danger: true, onSelect: () => setDeletingFolder(folder) },
  ];

  const buttons = (
    <div className="flex shrink-0 items-center gap-2">
      <input ref={filesInput} type="file" multiple tabIndex={-1} aria-hidden="true" className="sr-only" onChange={onPicked} />
      <input ref={folderInput} type="file" multiple tabIndex={-1} aria-hidden="true" className="sr-only" onChange={onPicked} {...({ webkitdirectory: '' } as object)} />
      <Button variant="outline" icon={<FolderPlus size={16} />} onClick={() => setNaming({ kind: 'new' })} className="hidden sm:inline-flex">
        {t('newFolder')}
      </Button>
      <IconButton variant="outline" label={t('newFolder')} icon={<FolderPlus size={18} />} onClick={() => setNaming({ kind: 'new' })} className="sm:hidden" />
      <div className="flex">
        <Button icon={<Upload size={16} />} onClick={() => filesInput.current?.click()} className="rounded-r-none">
          {t('upload')}
        </Button>
        <ActionMenu
          label={t('uploadMore')}
          triggerClassName="h-10 w-9 rounded-l-none border-l border-accent-ink/20 bg-accent text-accent-ink hover:bg-accent-hover hover:text-accent-ink"
          actions={[{ label: t('uploadFolder'), icon: FolderUp, onSelect: () => folderInput.current?.click() }]}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </ActionMenu>
      </div>
    </div>
  );

  const nothing = project.files.length === 0 && project.folders.length === 0 && uploading === 0;

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragOver={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setDropping(false);
        // The entries have to be taken now: the browser empties the drop once this returns.
        const entries = entriesOf(event.dataTransfer);
        const listed = fromFileList(event.dataTransfer.files);
        void (entries ? fromEntries(entries) : Promise.resolve(listed)).then(send, () => send(listed));
      }}
    >
      <SectionBody width="full">
        {nothing ? (
          <EmptyState className="py-20" icon={<Upload size={24} />} title={t('empty')} action={buttons} />
        ) : (
          <>
            <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                {here ? (
                  <nav aria-label={t('path')} className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm">
                    <button type="button" onClick={() => open(null)} className={cn(crumb, 'font-medium text-ink-muted hover:bg-muted hover:text-ink')}>
                      {t('top')}
                    </button>
                    {trail.map(folder => (
                      <Fragment key={folder.id}>
                        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-faint" />
                        {folder.id === hereId ? (
                          <span aria-current="page" className={cn(crumb, 'font-semibold text-ink')}>
                            {folder.name}
                          </span>
                        ) : (
                          <button type="button" onClick={() => open(folder.id)} className={cn(crumb, 'font-medium text-ink-muted hover:bg-muted hover:text-ink')}>
                            {folder.name}
                          </button>
                        )}
                      </Fragment>
                    ))}
                  </nav>
                ) : null}
                <p className="flex items-center gap-2.5 text-[13px] text-ink-muted tabular-nums">
                  {t('count', { count: files.length })}
                  {uploading > 0 ? <Spinner size={16} label={t('uploading')} /> : null}
                </p>
              </div>
              {buttons}
            </div>

            {folders.length === 0 && files.length === 0 ? (
              <EmptyState className="py-16" icon={<FolderOpen size={24} />} title={t('emptyFolder')} />
            ) : (
              <div className="space-y-7">
                {folders.length > 0 ? (
                  <section>
                    <h2 className={groupTitle}>
                      {t('folders')}
                      <span className="tabular-nums">{folders.length}</span>
                    </h2>
                    <ul className={grid}>
                      {folders.map(folder => (
                        <li key={folder.id} className={tile}>
                          <button type="button" onClick={() => open(folder.id)} aria-label={t('view', { name: folder.name })} className={tileFace}>
                            <span className="flex aspect-[4/3] items-center justify-center bg-accent-soft text-accent">
                              <FileIcon kind="folder" mime={null} name={folder.name} size={44} />
                            </span>
                          </button>
                          <div className="flex items-start gap-1 p-2.5 pr-1">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-ink" title={folder.name}>
                                {folder.name}
                              </p>
                              <p className="truncate text-xs text-ink-muted tabular-nums">{t('items', { count: itemsIn(folder.id) })}</p>
                            </div>
                            <ActionMenu label={t('actions', { name: folder.name })} actions={folderActions(folder)} triggerClassName="size-9">
                              <MoreHorizontal size={18} aria-hidden="true" />
                            </ActionMenu>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {FILE_GROUPS.map(group => {
                  const grouped = files.filter(file => fileGroup(file.name, file.mime) === group);
                  if (grouped.length === 0) return null;
                  return (
                    <section key={group}>
                      <h2 className={groupTitle}>
                        {t(`groups.${group}`)}
                        <span className="tabular-nums">{grouped.length}</span>
                      </h2>
                      <ul className={grid}>
                        {grouped.map(file => {
                          const body = (
                            <span className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted">
                              <FilePicture file={file} />
                              {project.cover?.id === file.id ? (
                                <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-card/90 px-2 py-0.5 text-xs font-medium text-ink shadow-xs">
                                  <ImageIcon size={12} aria-hidden="true" />
                                  {t('cover')}
                                </span>
                              ) : null}
                            </span>
                          );
                          return (
                            <li key={file.id} className={tile}>
                              {isViewable(file) ? (
                                <button type="button" onClick={() => setViewing(viewable.findIndex(other => other.id === file.id))} aria-label={t('view', { name: file.name })} className={tileFace}>
                                  {body}
                                </button>
                              ) : (
                                <a href={urls.file(file.id)} target="_blank" rel="noopener noreferrer" aria-label={t('view', { name: file.name })} className={tileFace}>
                                  {body}
                                </a>
                              )}
                              <div className="flex items-start gap-1 p-2.5 pr-1">
                                <div className="min-w-0 flex-1">
                                  <FileName name={file.name} className="text-sm font-semibold text-ink" />
                                  <p className="truncate text-xs text-ink-muted tabular-nums">{formatBytes(file.size, locale)}</p>
                                </div>
                                <ActionMenu label={t('actions', { name: file.name })} actions={actionsFor(file)} triggerClassName="size-9">
                                  <MoreHorizontal size={18} aria-hidden="true" />
                                </ActionMenu>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </SectionBody>

      {dropping ? (
        <div className="drop-overlay pointer-events-none absolute inset-0 z-20 flex p-4">
          <div className="drop-frame flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl">
            <span className="drop-badge flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink">
              <Upload size={28} aria-hidden="true" />
            </span>
            <p className="text-lg font-semibold text-ink">{t('dropHere')}</p>
          </div>
        </div>
      ) : null}

      <FileViewer files={viewable} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      <NameDialog naming={naming} onClose={() => setNaming(null)} onSave={saveName} />
      <MoveDialog
        moving={moving}
        folders={project.folders}
        onClose={() => setMoving(null)}
        onMove={to => {
          if (!moving) return Promise.resolve(false);
          return moving.kind === 'file' ? change(() => api.moveFile(project.id, moving.id, to)) : change(() => api.updateFolder(project.id, moving.id, { parentId: to }));
        }}
      />
      <Confirm
        open={deleting !== null}
        title={t('deleteTitle')}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await change(() => api.deleteFile(project.id, deleting.id), 'deleteFailed');
          setDeleting(null);
        }}
      >
        {t.rich('deleteBody', { name: deleting?.name ?? '', b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
      <Confirm
        open={deletingFolder !== null}
        title={t('deleteFolderTitle')}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setDeletingFolder(null)}
        onConfirm={async () => {
          if (deletingFolder) await change(() => api.deleteFolder(project.id, deletingFolder.id), 'deleteFailed');
          setDeletingFolder(null);
        }}
      >
        {t.rich('deleteFolderBody', {
          name: deletingFolder?.name ?? '',
          count: deletingFolder ? filesUnder(deletingFolder.id) : 0,
          b: chunks => <strong className="text-ink">{chunks}</strong>,
        })}
      </Confirm>
    </div>
  );
}
