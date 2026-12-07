'use client';

import { ImagePlus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Button, Input, Modal, Segmented, labelClasses } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pictureFit } from '@/modules/projects/components/bits';
import { KindPicker } from '@/modules/projects/components/kind-picker';
import { useFocusOnOpen } from '@/modules/projects/components/use-focus-on-open';
import type { NewProject } from '@/modules/projects/lib/api';
import { STAGES, type Kind, type Stage } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';
import { LIMITS } from '@/modules/projects/lib/validate';

interface NewProjectDialogProps {
  /** The stage it starts in, or null while the dialog is closed. */
  stage: Stage | null;
  onClose(): void;
  /** Makes the project, with its picture if one was chosen. Throws when it can't. */
  onCreate(project: NewProject, picture: File | null): Promise<void>;
}

/** A new project: its name, what it is made of, where it starts and, if wanted, a picture and a target day. */
export function NewProjectDialog({ stage: opened, onClose, onCreate }: NewProjectDialogProps) {
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [kinds, setKinds] = useState<Kind[]>(['HARDWARE']);
  const [stage, setStage] = useState<Stage>('IDEA');
  const [target, setTarget] = useState('');
  // The chosen picture, with the address it is shown from until it is uploaded.
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<Stage | null>(null);
  const nameRef = useFocusOnOpen<HTMLInputElement>(opened !== null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (shown !== opened) {
    setShown(opened);
    if (opened) {
      setName('');
      setSummary('');
      setKinds(['HARDWARE']);
      setStage(opened);
      setTarget('');
      setPicture(null);
    }
  }

  // A picture that is replaced, taken off or left behind gives its address back.
  useEffect(() => {
    const url = picture?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picture]);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onCreate({ name: name.trim(), summary: summary.trim(), kinds, stage, target: target || null, day: today() }, picture?.file ?? null);
    } catch {
      // The page says what went wrong; the dialog stays open to try again.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={opened !== null} label={t('tracker.new')} title={t('tracker.new')} onClose={onClose} dismissible={!saving}>
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input ref={nameRef} label={t('fields.name')} value={name} onChange={event => setName(event.target.value)} maxLength={LIMITS.name} required />
        <Input label={t('fields.summary')} value={summary} onChange={event => setSummary(event.target.value)} maxLength={LIMITS.summary} />
        <KindPicker value={kinds} onChange={setKinds} />
        <div>
          <span className={labelClasses}>{t('fields.stage')}</span>
          <Segmented ariaLabel={t('fields.stage')} value={stage} onChange={setStage} options={STAGES.map(value => ({ value, label: t(`stages.${value}`) }))} />
        </div>
        <Input
          label={t('fields.target')}
          type="date"
          value={target}
          onChange={event => setTarget(event.target.value)}
          className={target ? undefined : 'text-ink-faint'}
        />
        <div>
          <span className={labelClasses}>{t('fields.picture')}</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
            aria-label={t('fields.choosePicture')}
            className="sr-only"
            onChange={event => {
              const file = event.target.files?.[0];
              setPicture(file ? { file, url: URL.createObjectURL(file) } : null);
              event.target.value = '';
            }}
          />
          {picture ? (
            // The shape and the cut the picture gets on the project's card.
            <div className="relative aspect-video w-52 max-w-full overflow-hidden rounded-xl border border-line bg-muted">
              <img src={picture.url} alt="" className={cn('size-full', pictureFit({ mime: picture.file.type }))} />
              <button
                type="button"
                onClick={() => setPicture(null)}
                aria-label={t('fields.removePicture')}
                title={t('fields.removePicture')}
                className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-lg bg-card/90 text-ink shadow-xs transition-colors hover:bg-card focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-[92px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line-strong text-sm font-medium text-ink-muted transition-colors hover:border-accent hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25"
            >
              <ImagePlus size={22} aria-hidden="true" />
              {t('fields.choosePicture')}
            </button>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto">
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!name.trim() || saving} className="w-full sm:w-auto">
            {t('tracker.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
