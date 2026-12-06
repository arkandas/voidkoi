'use client';

import { CircleCheck, CircleDashed, Pencil, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { Confirm, type MenuAction } from '@/components/ui';
import { api } from '@/modules/projects/lib/api';
import type { EntryDto, FileDto } from '@/modules/projects/lib/api-types';

import { EntryDialog } from './entry-dialog';
import { FileViewer } from './file-viewer';
import { useProject } from './project-context';

/**
 * What every list of a project's entries shares: the menu of an entry a person
 * wrote, the dialogs it opens, and the viewer for an entry's pictures.
 */
export function useEntryActions(): { actionsFor(entry: EntryDto): MenuAction[]; openPicture(file: FileDto, pictures: FileDto[]): void; dialogs: ReactNode } {
  const t = useTranslations('projects.log');
  const { project, change } = useProject();
  const [editing, setEditing] = useState<EntryDto | null>(null);
  const [deleting, setDeleting] = useState<EntryDto | null>(null);
  const [viewing, setViewing] = useState<{ files: FileDto[]; index: number } | null>(null);

  const actionsFor = (entry: EntryDto): MenuAction[] => [
    { label: t('edit'), icon: Pencil, onSelect: () => setEditing(entry) },
    {
      label: entry.solved ? t('markUnsolved') : t('markSolved'),
      icon: entry.solved ? CircleDashed : CircleCheck,
      onSelect: () => void change(() => api.updateEntry(project.id, entry.id, { solved: !entry.solved })),
      hidden: entry.kind !== 'PROBLEM',
    },
    { label: t('delete'), icon: Trash, danger: true, onSelect: () => setDeleting(entry) },
  ];

  const dialogs = (
    <>
      <EntryDialog entry={editing} onClose={() => setEditing(null)} onSave={changes => (editing ? change(() => api.updateEntry(project.id, editing.id, changes)) : Promise.resolve(false))} />
      <Confirm
        open={deleting !== null}
        title={t('deleteTitle')}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await change(() => api.deleteEntry(project.id, deleting.id), 'deleteFailed');
          setDeleting(null);
        }}
      >
        {t('deleteBody')}
      </Confirm>
      <FileViewer
        files={viewing?.files ?? []}
        index={viewing?.index ?? null}
        onIndex={index => setViewing(current => (current ? { ...current, index } : current))}
        onClose={() => setViewing(null)}
      />
    </>
  );

  return { actionsFor, openPicture: (file, pictures) => setViewing({ files: pictures, index: Math.max(0, pictures.findIndex(other => other.id === file.id)) }), dialogs };
}
