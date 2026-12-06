'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';

import { Button, Input, Modal, Select } from '@/components/ui';
import { useProjects } from '@/modules/projects/components/projects-context';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';
import type { PartInput } from '@/modules/projects/lib/api';
import { PART_STATUSES, type PartStatus } from '@/modules/projects/lib/api-types';
import { parseAmount } from '@/modules/projects/lib/money';
import { LIMITS } from '@/modules/projects/lib/validate';

interface BulkDialogProps {
  /** How many parts it changes, or null while it is closed. */
  count: number | null;
  /** The suppliers the project already buys from, offered as the field is typed in. */
  suppliers: string[];
  onClose(): void;
  onSave(changes: Omit<PartInput, 'name'>): Promise<boolean>;
}

/** The same change to every part selected: only the fields filled in are changed. */
export function BulkDialog({ count, suppliers, onClose, onSave }: BulkDialogProps) {
  const t = useTranslations('projects.parts');
  const tCommon = useTranslations('common');
  const { currency } = useProjects();
  const listId = useId();
  const [status, setStatus] = useState<PartStatus | ''>('');
  const [supplier, setSupplier] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [footprint, setFootprint] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<number | null>(null);
  const field = useFocusOnOpen<HTMLInputElement>(count !== null);

  if (shown !== count) {
    setShown(count);
    if (count !== null && shown === null) {
      setStatus('');
      setSupplier('');
      setManufacturer('');
      setFootprint('');
      setPrice('');
      setNotes('');
    }
  }

  const amount = price.trim() === '' ? undefined : parseAmount(price);
  const changes: Omit<PartInput, 'name'> = {
    ...(status ? { status } : {}),
    ...(supplier.trim() ? { supplier: supplier.trim() } : {}),
    ...(manufacturer.trim() ? { manufacturer: manufacturer.trim() } : {}),
    ...(footprint.trim() ? { footprint: footprint.trim() } : {}),
    ...(typeof amount === 'number' ? { unitPrice: amount } : {}),
    ...(notes.trim() ? { notes: notes.trim() } : {}),
  };
  const valid = amount !== null && Object.keys(changes).length > 0;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const saved = await onSave(changes);
    setSaving(false);
    if (saved) onClose();
  };

  const heading = t('bulkTitle', { count: count ?? shown ?? 0 });

  return (
    <Modal open={count !== null} size="lg" label={heading} title={heading} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label={t('status')}
            value={status}
            onChange={event => setStatus(event.target.value as PartStatus | '')}
            options={[{ value: '', label: t('leave') }, ...PART_STATUSES.map(value => ({ value, label: t(`statuses.${value}`) }))]}
          />
          <Input ref={field} label={t('supplier')} value={supplier} onChange={event => setSupplier(event.target.value)} maxLength={LIMITS.supplier} list={listId} placeholder={t('leave')} />
          <datalist id={listId}>
            {suppliers.map(value => (
              <option key={value} value={value} />
            ))}
          </datalist>
          <Input label={t('manufacturer')} value={manufacturer} onChange={event => setManufacturer(event.target.value)} maxLength={LIMITS.manufacturer} placeholder={t('leave')} />
          <Input label={t('footprint')} value={footprint} onChange={event => setFootprint(event.target.value)} maxLength={LIMITS.footprint} spellCheck={false} placeholder={t('leave')} />
          <Input
            label={t('unitPrice', { currency })}
            inputMode="decimal"
            value={price}
            onChange={event => setPrice(event.target.value)}
            placeholder={t('leave')}
            error={amount === null ? t('priceError') : null}
          />
          <Input label={t('notes')} value={notes} onChange={event => setNotes(event.target.value)} maxLength={LIMITS.partNotes} placeholder={t('leave')} />
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || saving} className="w-full sm:w-auto">
            {tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
