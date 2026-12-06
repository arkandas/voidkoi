'use client';

import { Activity as ActivityIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { PageHeader, PageLayout } from '@/components/layout/page-layout';
import { EmptyState, Spinner } from '@/components/ui';
import { useApiError } from '@/lib/use-api-error';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { EntryView, Feed } from '@/modules/projects/components/project/entry';
import { FileViewer } from '@/modules/projects/components/project/file-viewer';
import { api } from '@/modules/projects/lib/api';
import type { ActivityItem, FileDto } from '@/modules/projects/lib/api-types';
import { formatWeekday } from '@/modules/projects/lib/format';

/** The latest in the log of every project in hand, day by day. */
export function Activity() {
  const t = useTranslations('projects');
  const locale = useLocale();
  const apiError = useApiError();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [viewing, setViewing] = useState<{ files: FileDto[]; index: number } | null>(null);

  useEffect(() => {
    let current = true;
    api.activity().then(
      loaded => {
        if (!current) return;
        setItems(loaded);
        setFailed(null);
      },
      error => {
        if (current) setFailed(apiError(error, 'loadFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, apiError]);

  const days = [...new Set((items ?? []).map(item => item.entry.day))];

  return (
    <PageLayout header={<PageHeader icon={<ActivityIcon size={18} />} title={t('nav.activity')} />}>
      {failed && !items ? (
        <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} />
      ) : !items ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState className="py-20" icon={<ActivityIcon size={24} />} title={t('activity.empty')} />
      ) : (
        <div className="mx-auto w-full max-w-3xl space-y-6">
          {days.map(day => (
            <section key={day}>
              <h2 className="mb-3 text-[13px] font-semibold text-ink-muted">{formatWeekday(day, locale)}</h2>
              <Feed>
                {items
                  .filter(item => item.entry.day === day)
                  .map(item => (
                    <EntryView
                      key={item.entry.id}
                      entry={item.entry}
                      project={item.project}
                      onPicture={(file, pictures) => setViewing({ files: pictures, index: Math.max(0, pictures.findIndex(other => other.id === file.id)) })}
                    />
                  ))}
              </Feed>
            </section>
          ))}
        </div>
      )}
      <FileViewer
        files={viewing?.files ?? []}
        index={viewing?.index ?? null}
        onIndex={index => setViewing(current => (current ? { ...current, index } : current))}
        onClose={() => setViewing(null)}
      />
    </PageLayout>
  );
}
