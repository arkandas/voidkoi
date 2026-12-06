'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { Button, Input, Modal, Select } from '@/components/ui';
import type { MilestoneInput } from '@/modules/projects/lib/api';
import { STAGES, type MilestoneDto, type Stage } from '@/modules/projects/lib/api-types';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

export type MilestoneDialogState = { mode: 'create'; stage: Stage } | { mode: 'edit'; milestone: MilestoneDto } | null;

/** The stages a milestone can belong to: an idea has nothing to reach yet. */
export const MILESTONE_STAGES = STAGES.filter(stage => stage !== 'IDEA');

/** A new milestone, or one being changed: what it is, the stage it belongs to and the day it is due. */
export function MilestoneDialog({ state, onClose, onSave }: { state: MilestoneDialogState; onClose(): void; onSave(input: MilestoneInput): Promise<boolean> }) {
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<Stage>('DESIGN');
  const [due, setDue] = useState('');
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<MilestoneDialogState>(null);
  const field = useFocusOnOpen<HTMLInputElement>(state !== null);

  if (shown !== state) {
    setShown(state);
    if (state) {
      const milestone = state.mode === 'edit' ? state.milestone : null;
      setTitle(milestone?.title ?? '');
      setStage(milestone?.stage ?? (state.mode === 'create' ? state.stage : 'DESIGN'));
      setDue(milestone?.due ?? '');
    }
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const saved = await onSave({ title: title.trim(), stage, due: due || null });
    setSaving(false);
    if (saved) onClose();
  };

  const heading = state?.mode === 'edit' ? t('milestones.editTitle') : t('milestones.add');

  return (
    <Modal open={state !== null} label={heading} title={heading} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={field} label={t('milestones.title')} value={title} onChange={event => setTitle(event.target.value)} maxLength={LIMITS.milestone} required />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label={t('fields.stage')}
            value={stage}
            onChange={event => setStage(event.target.value as Stage)}
            options={MILESTONE_STAGES.map(value => ({ value, label: t(`stages.${value}`) }))}
          />
          <Input label={t('milestones.due')} type="date" value={due} onChange={event => setDue(event.target.value)} className={due ? undefined : 'text-ink-faint'} />
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!title.trim() || saving} className="w-full sm:w-auto">
            {state?.mode === 'edit' ? tCommon('save') : t('milestones.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
