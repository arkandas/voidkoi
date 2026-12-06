'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';

import { Button, Input, Modal, Select } from '@/components/ui';
import { useProjects } from '@/modules/projects/components/projects-context';
import type { PartInput } from '@/modules/projects/lib/api';
import { PART_STATUSES, type PartDto, type PartStatus } from '@/modules/projects/lib/api-types';
import { amountText, parseAmount } from '@/modules/projects/lib/money';
import { LIMITS } from '@/modules/projects/lib/validate';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';

export type PartDialogState = { mode: 'create' } | { mode: 'edit'; part: PartDto } | null;

interface PartDialogProps {
  state: PartDialogState;
  /** The suppliers the project already buys from, offered as the field is typed in. */
  suppliers: string[];
  onClose(): void;
  onSave(input: PartInput): Promise<boolean>;
}

/** A new part, or one being changed: what it is, where it goes, how many, what one costs, where it comes from and whether it is here. */
export function PartDialog({ state, suppliers, onClose, onSave }: PartDialogProps) {
  const t = useTranslations('projects.parts');
  const tCommon = useTranslations('common');
  const { currency } = useProjects();
  const listId = useId();
  const [name, setName] = useState('');
  const [reference, setReference] = useState('');
  const [footprint, setFootprint] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [mpn, setMpn] = useState('');
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [supplier, setSupplier] = useState('');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<PartStatus>('TO_ORDER');
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<PartDialogState>(null);
  const field = useFocusOnOpen<HTMLInputElement>(state !== null);

  if (shown !== state) {
    setShown(state);
    if (state) {
      const part = state.mode === 'edit' ? state.part : null;
      setName(part?.name ?? '');
      setReference(part?.reference ?? '');
      setFootprint(part?.footprint ?? '');
      setPartNumber(part?.partNumber ?? '');
      setManufacturer(part?.manufacturer ?? '');
      setMpn(part?.mpn ?? '');
      setNotes(part?.notes ?? '');
      setQuantity(String(part?.quantity ?? 1));
      setPrice(part ? amountText(part.unitPrice) : '');
      setSupplier(part?.supplier ?? '');
      setUrl(part?.url ?? '');
      setStatus(part?.status ?? 'TO_ORDER');
    }
  }

  const count = /^\d{1,7}$/.test(quantity.trim()) ? Number(quantity) : null;
  const amount = price.trim() === '' ? 0 : parseAmount(price);
  const link = url.trim();
  const linkError = link !== '' && !/^https?:\/\/\S+$/i.test(link);
  const valid = name.trim() !== '' && count !== null && amount !== null && !linkError;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const saved = await onSave({
      name: name.trim(),
      reference: reference.trim(),
      footprint: footprint.trim(),
      quantity: count,
      unitPrice: amount,
      supplier: supplier.trim(),
      partNumber: partNumber.trim(),
      manufacturer: manufacturer.trim(),
      mpn: mpn.trim(),
      url: link || null,
      notes: notes.trim(),
      status,
    });
    setSaving(false);
    if (saved) onClose();
  };

  const heading = state?.mode === 'edit' ? t('editTitle') : t('add');

  return (
    <Modal open={state !== null} size="lg" label={heading} title={heading} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input ref={field} label={t('name')} value={name} onChange={event => setName(event.target.value)} maxLength={LIMITS.partName} required />
          <Input label={t('reference')} value={reference} onChange={event => setReference(event.target.value)} maxLength={LIMITS.reference} spellCheck={false} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <Input label={t('footprint')} value={footprint} onChange={event => setFootprint(event.target.value)} maxLength={LIMITS.footprint} spellCheck={false} />
          </div>
          <Input
            label={t('quantity')}
            inputMode="numeric"
            value={quantity}
            onChange={event => setQuantity(event.target.value)}
            error={quantity.trim() !== '' && count === null ? t('quantityError') : null}
          />
          <Input
            label={t('unitPrice', { currency })}
            inputMode="decimal"
            value={price}
            onChange={event => setPrice(event.target.value)}
            error={amount === null ? t('priceError') : null}
          />
          <div className="col-span-2 sm:col-span-1">
            <Select
              label={t('status')}
              value={status}
              onChange={event => setStatus(event.target.value as PartStatus)}
              options={PART_STATUSES.map(value => ({ value, label: t(`statuses.${value}`) }))}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t('supplier')} value={supplier} onChange={event => setSupplier(event.target.value)} maxLength={LIMITS.supplier} list={listId} />
          <datalist id={listId}>
            {suppliers.map(value => (
              <option key={value} value={value} />
            ))}
          </datalist>
          <Input label={t('partNumber')} value={partNumber} onChange={event => setPartNumber(event.target.value)} maxLength={LIMITS.partNumber} spellCheck={false} />
          <Input label={t('manufacturer')} value={manufacturer} onChange={event => setManufacturer(event.target.value)} maxLength={LIMITS.manufacturer} />
          <Input label={t('mpn')} value={mpn} onChange={event => setMpn(event.target.value)} maxLength={LIMITS.mpn} spellCheck={false} />
        </div>
        <Input
          label={t('link')}
          type="url"
          value={url}
          onChange={event => setUrl(event.target.value)}
          maxLength={LIMITS.url}
          spellCheck={false}
          error={linkError ? t('linkError') : null}
        />
        <Input label={t('notes')} value={notes} onChange={event => setNotes(event.target.value)} maxLength={LIMITS.partNotes} />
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
