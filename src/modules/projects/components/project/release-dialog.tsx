'use client';

import { Upload } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';

import { Button, Input, Modal, Segmented, Select, Spinner, Textarea, labelClasses } from '@/components/ui';
import { formatBytes } from '@/lib/format';
import { FileName } from '@/modules/projects/components/bits';
import type { ReleaseInput } from '@/modules/projects/lib/api';
import type { Kind, ReleaseDto } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

import { useProject } from './project-context';

export type ReleaseDialogState = { mode: 'create' } | { mode: 'edit'; release: ReleaseDto } | null;

/** A new release, or one being changed: its name, what it is, the day it came out or is planned for, what changed and its files. */
export function ReleaseDialog({ state, onClose, onSave }: { state: ReleaseDialogState; onClose(): void; onSave(input: ReleaseInput): Promise<boolean> }) {
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const { project, upload, uploading } = useProject();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>('HARDWARE');
  const [out, setOut] = useState<'released' | 'planned'>('released');
  const [day, setDay] = useState('');
  const [notes, setNotes] = useState('');
  const [fileIds, setFileIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<ReleaseDialogState>(null);
  const field = useFocusOnOpen<HTMLInputElement>(state !== null);
  const fileInput = useRef<HTMLInputElement>(null);

  if (shown !== state) {
    setShown(state);
    if (state) {
      const release = state.mode === 'edit' ? state.release : null;
      setName(release?.name ?? '');
      setKind(release?.kind ?? project.kinds[0] ?? 'HARDWARE');
      setOut(release && release.releasedOn === null ? 'planned' : 'released');
      setDay(release ? (release.releasedOn ?? release.plannedOn ?? '') : today());
      setNotes(release?.notes ?? '');
      setFileIds(release?.files.map(file => file.id) ?? []);
    }
  }

  const valid = name.trim() !== '' && (out === 'planned' || day !== '');

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const saved = await onSave({
      name: name.trim(),
      kind,
      releasedOn: out === 'released' ? day : null,
      plannedOn: out === 'planned' ? day || null : null,
      notes,
      fileIds: fileIds.filter(id => project.files.some(file => file.id === id)).slice(0, LIMITS.attached),
    });
    setSaving(false);
    if (saved) onClose();
  };

  const add = async (files: File[]): Promise<void> => {
    const arrived = await upload(files);
    setFileIds(current => [...current, ...arrived.map(file => file.id)]);
  };

  const heading = state?.mode === 'edit' ? t('releases.editTitle') : t('releases.add');

  return (
    <Modal open={state !== null} size="lg" label={heading} title={heading} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <Input ref={field} label={t('releases.name')} value={name} onChange={event => setName(event.target.value)} maxLength={LIMITS.release} required />
          <Select
            label={t('fields.kind')}
            value={kind}
            onChange={event => setKind(event.target.value as Kind)}
            options={[...new Set([...project.kinds, kind])].map(value => ({ value, label: t(`kinds.${value}`) }))}
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            ariaLabel={t('releases.state')}
            value={out}
            onChange={setOut}
            options={[
              { value: 'released', label: t('releases.released') },
              { value: 'planned', label: t('releases.planned') },
            ]}
          />
          <div className="w-full sm:w-44">
            <Input
              type="date"
              aria-label={out === 'released' ? t('releases.releasedOn') : t('releases.plannedFor')}
              value={day}
              onChange={event => setDay(event.target.value)}
              className={day ? undefined : 'text-ink-faint'}
            />
          </div>
        </div>
        <Textarea label={t('releases.notes')} value={notes} onChange={event => setNotes(event.target.value)} rows={5} maxLength={LIMITS.notes} className="h-32 sm:h-auto" />
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <span className={`${labelClasses} mb-0`}>{t('releases.files')}</span>
            <input
              ref={fileInput}
              type="file"
              multiple
              aria-label={t('files.upload')}
              className="sr-only"
              onChange={event => {
                void add(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <Button variant="outline" size="sm" icon={uploading > 0 ? <Spinner size={14} /> : <Upload size={15} />} onClick={() => fileInput.current?.click()}>
              {t('files.upload')}
            </Button>
          </div>
          {project.files.length > 0 ? (
            <ul className="themed-scroll max-h-44 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-raised">
              {project.files.map(file => {
                const checked = fileIds.includes(file.id);
                return (
                  <li key={file.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors hover:bg-muted">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setFileIds(current => (checked ? current.filter(id => id !== file.id) : [...current, file.id]))}
                        className="size-[18px] shrink-0 cursor-pointer rounded"
                      />
                      <FileName name={file.name} className="flex-1 font-medium text-ink" />
                      <span className="shrink-0 text-xs text-ink-muted tabular-nums">{formatBytes(file.size, locale)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || saving || uploading > 0} className="w-full sm:w-auto">
            {state?.mode === 'edit' ? tCommon('save') : t('releases.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
