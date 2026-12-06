'use client';

import { Coins } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import { Card, CardTitle, Select, Spinner, useToast } from '@/components/ui';
import { useApiError } from '@/lib/use-api-error';
import { api } from '@/modules/projects/lib/api';
import { CURRENCIES } from '@/modules/projects/lib/money';

/** Projects in Settings: the currency parts and budgets are priced in. */
export default function ProjectsSettings() {
  const t = useTranslations('projects.settings');
  const locale = useLocale();
  const toast = useToast();
  const apiError = useApiError();
  const [currency, setCurrency] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.settings().then(
      settings => {
        if (active) setCurrency(settings.currency);
      },
      error => {
        if (!active) return;
        setFailed(true);
        toast.show(apiError(error, 'loadFailed'), 'error');
      },
    );
    return () => {
      active = false;
    };
  }, [toast, apiError]);

  // Each currency by its name in the reader's language, then its code: "Euro (EUR)".
  const options = useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'currency' });
    return CURRENCIES.map(code => {
      const name = names.of(code) ?? code;
      return { value: code, label: `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)} (${code})` };
    });
  }, [locale]);

  /** Shown at once. Should the server say no, what it has is read again. */
  const change = (next: string): void => {
    setCurrency(next);
    api.saveSettings({ currency: next }).catch(error => {
      toast.show(apiError(error, 'saveFailed'), 'error');
      api.settings().then(settings => setCurrency(settings.currency), () => {});
    });
  };

  if (failed) return null;
  if (!currency) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <Card>
      <CardTitle>{t('currency')}</CardTitle>
      <div className="mt-4 sm:max-w-xs">
        <Select aria-label={t('currency')} icon={<Coins size={16} />} options={options} value={currency} onChange={event => change(event.target.value)} />
      </div>
    </Card>
  );
}
