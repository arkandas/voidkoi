'use client';

import { NotebookPen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { EmptyState, Segmented } from '@/components/ui';

import { Composer } from './composer';
import { EntryView, Feed } from './entry';
import { useProject } from './project-context';
import { SectionBody } from './section';
import { useEntryActions } from './use-entry-actions';

const FILTERS = ['all', 'NOTE', 'DECISION', 'PROBLEM', 'auto'] as const;
type Filter = (typeof FILTERS)[number];

/** A project's log: where a new entry is written, and every entry so far, the newest first. */
export function Log() {
  const t = useTranslations('projects.log');
  const { project } = useProject();
  const { actionsFor, openPicture, dialogs } = useEntryActions();
  const [filter, setFilter] = useState<Filter>('all');

  const written = (kind: string) => kind === 'NOTE' || kind === 'DECISION' || kind === 'PROBLEM';
  const shown = project.entries.filter(entry => filter === 'all' || (filter === 'auto' ? !written(entry.kind) : entry.kind === filter));

  return (
    <SectionBody width="narrow">
      <Composer />
      <div className="mt-4 mb-3.5">
        <Segmented ariaLabel={t('show')} size="sm" value={filter} onChange={setFilter} options={FILTERS.map(value => ({ value, label: t(`filters.${value}`) }))} />
      </div>
      {shown.length > 0 ? (
        <Feed>
          {shown.map(entry => (
            <EntryView key={entry.id} entry={entry} onPicture={openPicture} actions={written(entry.kind) ? actionsFor(entry) : undefined} />
          ))}
        </Feed>
      ) : (
        <EmptyState icon={<NotebookPen size={24} />} title={project.entries.length === 0 ? t('empty') : t('emptyFilter')} />
      )}
      {dialogs}
    </SectionBody>
  );
}
