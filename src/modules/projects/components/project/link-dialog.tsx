'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { Button, Input, Modal } from '@/components/ui';
import type { LinkInput } from '@/modules/projects/lib/api';
import type { LinkDto } from '@/modules/projects/lib/api-types';
import { linkAddress } from '@/modules/projects/lib/links';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

export type LinkDialogState = { mode: 'create' } | { mode: 'edit'; link: LinkDto } | null;

/** A new link, or one being changed: what it is called and where it leads. */
export function LinkDialog({ state, onClose, onSave }: { state: LinkDialogState; onClose(): void; onSave(input: LinkInput): Promise<boolean> }) {
  const t = useTranslations('projects.links');
  const tCommon = useTranslations('common');
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<LinkDialogState>(null);
  const field = useFocusOnOpen<HTMLInputElement>(state !== null);

  if (shown !== state) {
    setShown(state);
    if (state) {
      setLabel(state.mode === 'edit' ? state.link.label : '');
      setUrl(state.mode === 'edit' ? state.link.url : '');
    }
  }

  const address = typeof window === 'undefined' ? null : linkAddress(url, window.location.origin);
  const valid = label.trim() !== '' && address !== null;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const saved = await onSave({ label: label.trim(), url: address });
    setSaving(false);
    if (saved) onClose();
  };

  const heading = state?.mode === 'edit' ? t('editTitle') : t('add');

  return (
    <Modal open={state !== null} label={heading} title={heading} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={field} label={t('label')} value={label} onChange={event => setLabel(event.target.value)} maxLength={LIMITS.label} required />
        <Input
          label={t('address')}
          value={url}
          onChange={event => setUrl(event.target.value)}
          maxLength={LIMITS.url}
          spellCheck={false}
          error={url.trim() !== '' && address === null ? t('addressError') : null}
        />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || saving} className="w-full sm:w-auto">
            {state?.mode === 'edit' ? tCommon('save') : t('add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
