'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { Button, Input, Modal } from '@/components/ui';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

/** Why a project is put on hold. The reason shows on its card until it is picked up again. */
export function HoldDialog({ open, onClose, onHold }: { open: boolean; onClose(): void; onHold(reason: string): Promise<boolean> }) {
  const t = useTranslations('projects.project');
  const tCommon = useTranslations('common');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const field = useFocusOnOpen<HTMLInputElement>(open);

  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setReason('');
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const held = await onHold(reason.trim());
    setSaving(false);
    if (held) onClose();
  };

  return (
    <Modal open={open} label={t('hold')} title={t('hold')} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={field} label={t('holdReason')} value={reason} onChange={event => setReason(event.target.value)} maxLength={LIMITS.holdReason} />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            {t('hold')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
