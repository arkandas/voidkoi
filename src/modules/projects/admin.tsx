'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button, Card, CardTitle, Spinner, Switch, useToast } from '@/components/ui';
import { SizeInput } from '@/components/ui/size-input';
import { useApiError } from '@/lib/use-api-error';
import { api } from '@/modules/projects/lib/api';
import type { ProjectsAdminSettingsDto } from '@/modules/projects/lib/api-types';

/** What the switch starts from when it is turned on: 1 GB, the limit before anyone sets one. */
const ONE_GB = 1024 ** 3;

function LimitsCard({ settings, onSaved }: { settings: ProjectsAdminSettingsDto; onSaved(settings: ProjectsAdminSettingsDto): void }) {
  const t = useTranslations('projects.admin.limits');
  const toast = useToast();
  const apiError = useApiError();
  const [maxUpload, setMaxUpload] = useState<number | null>(settings.maxUploadBytes);
  const [limitUpload, setLimitUpload] = useState(settings.maxUploadBytes !== null);
  const [saving, setSaving] = useState(false);

  const next: ProjectsAdminSettingsDto = { maxUploadBytes: limitUpload ? maxUpload : null };
  const invalid = limitUpload && maxUpload === null;
  const changed = next.maxUploadBytes !== settings.maxUploadBytes;

  const save = async (): Promise<void> => {
    setSaving(true);
    try {
      onSaved(await api.saveAdminSettings(next));
      toast.show(t('saved'), 'success');
    } catch (error) {
      toast.show(apiError(error, 'saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardTitle>{t('title')}</CardTitle>
      <div className="mt-5 space-y-5">
        <div className="space-y-3">
          <Switch
            label={t('upload')}
            checked={limitUpload}
            onChange={checked => {
              setLimitUpload(checked);
              if (checked && maxUpload === null) setMaxUpload(ONE_GB);
            }}
          />
          {limitUpload ? <SizeInput label={t('upload')} bytes={maxUpload} onChange={setMaxUpload} /> : null}
        </div>
        <div className="flex justify-end">
          <Button onClick={() => void save()} disabled={saving || invalid || !changed}>
            {t('save')}
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Projects in Admin: the biggest file a project takes, for every account. */
export default function ProjectsAdmin() {
  const toast = useToast();
  const apiError = useApiError();
  const [settings, setSettings] = useState<ProjectsAdminSettingsDto | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.adminSettings().then(
      loaded => {
        if (!cancelled) setSettings(loaded);
      },
      (error: unknown) => {
        if (!cancelled) toast.show(apiError(error, 'loadFailed'), 'error');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [toast, apiError]);

  if (!settings) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  }
  return <LimitsCard settings={settings} onSaved={setSettings} />;
}
