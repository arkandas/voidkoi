'use client';

import { useTranslations } from 'next-intl';

import { labelClasses } from '@/components/ui';
import { cn } from '@/lib/cn';
import { KIND_ICONS } from '@/modules/projects/components/bits';
import { KINDS, type Kind } from '@/modules/projects/lib/api-types';

/** What a project is made of: any of hardware, firmware and software, and at least one. */
export function KindPicker({ value, onChange }: { value: Kind[]; onChange(kinds: Kind[]): void }) {
  const t = useTranslations('projects');
  return (
    <div>
      <span className={labelClasses}>{t('fields.kind')}</span>
      <div role="group" aria-label={t('fields.kind')} className="flex flex-wrap gap-2">
        {KINDS.map(kind => {
          const Icon = KIND_ICONS[kind];
          const on = value.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={on}
              // The last one stays on: a project is made of something.
              disabled={on && value.length === 1}
              onClick={() => onChange(on ? value.filter(other => other !== kind) : KINDS.filter(other => other === kind || value.includes(other)))}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors disabled:cursor-default',
                'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
                on ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line-strong bg-surface font-medium text-ink-muted hover:text-ink',
              )}
            >
              <Icon size={15} aria-hidden="true" />
              {t(`kinds.${kind}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
