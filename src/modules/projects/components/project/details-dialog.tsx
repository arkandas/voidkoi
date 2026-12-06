'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { Button, Input, Modal, Textarea } from '@/components/ui';
import { KindPicker } from '@/modules/projects/components/kind-picker';
import { useProjects } from '@/modules/projects/components/projects-context';
import type { ProjectInput } from '@/modules/projects/lib/api';
import type { Kind, ProjectDetail } from '@/modules/projects/lib/api-types';
import { amountText, parseAmount } from '@/modules/projects/lib/money';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

interface DetailsDialogProps {
  /** The project being edited, or null while the dialog is closed. */
  project: ProjectDetail | null;
  onClose(): void;
  /** Saves the changes. Resolves to whether it worked. */
  onSave(changes: ProjectInput): Promise<boolean>;
}

/** A project's own details: its name, what it is, what it is made of, its target, its budget and its tags. */
export function DetailsDialog({ project, onClose, onSave }: DetailsDialogProps) {
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');
  const { currency } = useProjects();
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [about, setAbout] = useState('');
  const [kinds, setKinds] = useState<Kind[]>(['HARDWARE']);
  const [target, setTarget] = useState('');
  const [budget, setBudget] = useState('');
  const [tags, setTags] = useState('');
  const [saving, setSaving] = useState(false);
  const field = useFocusOnOpen<HTMLInputElement>(project !== null);
  const [shown, setShown] = useState<ProjectDetail | null>(null);

  if (shown !== project) {
    setShown(project);
    if (project) {
      setName(project.name);
      setSummary(project.summary);
      setAbout(project.about);
      setKinds(project.kinds);
      setTarget(project.target ?? '');
      setBudget(project.budget === null ? '' : amountText(project.budget));
      setTags(project.tags.join(', '));
    }
  }

  const amount = budget.trim() === '' ? null : parseAmount(budget);
  const budgetError = budget.trim() !== '' && amount === null;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!name.trim() || budgetError || saving) return;
    setSaving(true);
    const saved = await onSave({
      name: name.trim(),
      summary: summary.trim(),
      about,
      kinds,
      target: target || null,
      budget: amount,
      tags: tags
        .split(',')
        .map(tag => tag.trim())
        .filter(Boolean)
        .slice(0, LIMITS.tags),
    });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal open={project !== null} size="lg" label={t('project.edit')} title={t('project.edit')} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={field} label={t('fields.name')} value={name} onChange={event => setName(event.target.value)} maxLength={LIMITS.name} required />
        <Input label={t('fields.summary')} value={summary} onChange={event => setSummary(event.target.value)} maxLength={LIMITS.summary} />
        <Textarea label={t('fields.about')} value={about} onChange={event => setAbout(event.target.value)} rows={6} maxLength={LIMITS.about} className="h-36 sm:h-auto" />
        <KindPicker value={kinds} onChange={setKinds} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label={t('fields.target')}
            type="date"
            value={target}
            onChange={event => setTarget(event.target.value)}
            className={target ? undefined : 'text-ink-faint'}
          />
          <Input
            label={t('fields.budget', { currency })}
            inputMode="decimal"
            value={budget}
            onChange={event => setBudget(event.target.value)}
            error={budgetError ? t('fields.amountError') : null}
          />
        </div>
        <Input label={t('fields.tags')} value={tags} onChange={event => setTags(event.target.value)} placeholder={t('fields.tagsPlaceholder')} spellCheck={false} />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!name.trim() || budgetError || saving} className="w-full sm:w-auto">
            {tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
