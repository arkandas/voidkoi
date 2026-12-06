'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { Button, Input, Modal, Segmented, Textarea } from '@/components/ui';
import type { EntryInput } from '@/modules/projects/lib/api';
import { WRITTEN_KINDS, type EntryDto, type WrittenKind } from '@/modules/projects/lib/api-types';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

/** An entry of the log being changed: its words, its kind and the day it is about. */
export function EntryDialog({ entry, onClose, onSave }: { entry: EntryDto | null; onClose(): void; onSave(changes: EntryInput): Promise<boolean> }) {
  const t = useTranslations('projects.log');
  const tCommon = useTranslations('common');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<WrittenKind>('NOTE');
  const [day, setDay] = useState('');
  const [saving, setSaving] = useState(false);
  const field = useFocusOnOpen<HTMLTextAreaElement>(entry !== null);
  const [shown, setShown] = useState<EntryDto | null>(null);

  if (shown !== entry) {
    setShown(entry);
    if (entry) {
      setText(entry.text);
      setKind(entry.kind as WrittenKind);
      setDay(entry.day);
    }
  }

  const empty = !text.trim() && (entry?.files.length ?? 0) === 0;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (saving || empty || !day) return;
    setSaving(true);
    const saved = await onSave({ text: text.trim(), kind, day });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal open={entry !== null} size="lg" label={t('editTitle')} title={t('editTitle')} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Textarea ref={field} value={text} onChange={event => setText(event.target.value)} aria-label={t('add')} rows={7} maxLength={LIMITS.entry} className="h-40 sm:h-auto" />
        <div className="flex flex-wrap items-end gap-3">
          <Segmented ariaLabel={t('kind')} value={kind} onChange={setKind} options={WRITTEN_KINDS.map(value => ({ value, label: t(`kinds.${value}`) }))} />
          <div className="w-full sm:w-44">
            <Input type="date" aria-label={t('day')} value={day} onChange={event => setDay(event.target.value)} required />
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={saving || empty || !day} className="w-full sm:w-auto">
            {tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
