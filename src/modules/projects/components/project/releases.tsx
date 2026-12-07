'use client';

import { CalendarClock, CircleCheck, MoreHorizontal, Pencil, Plus, Tag, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Markdown } from '@/components/markdown';
import { ActionMenu, Badge, Button, Card, Confirm, EmptyState } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useFormat } from '@/modules/projects/components/bits';
import { api, type ReleaseInput } from '@/modules/projects/lib/api';
import type { FileDto, ReleaseDto } from '@/modules/projects/lib/api-types';
import { isViewable } from '@/modules/projects/lib/file-groups';
import { today } from '@/modules/projects/lib/format';

import { FileChip } from './file-chip';
import { FileViewer } from './file-viewer';
import { useProject } from './project-context';
import { ReleaseDialog, type ReleaseDialogState } from './release-dialog';
import { SectionBody } from './section';

/** What a project has put out and what it plans to: board revisions and versions, each with its notes and files. */
export function Releases() {
  const t = useTranslations('projects');
  const format = useFormat();
  const { project, change } = useProject();
  const [dialog, setDialog] = useState<ReleaseDialogState>(null);
  const [deleting, setDeleting] = useState<ReleaseDto | null>(null);
  // The files of one release that the viewer is paging through.
  const [viewing, setViewing] = useState<{ files: FileDto[]; index: number } | null>(null);

  const save = (input: ReleaseInput): Promise<boolean> =>
    dialog?.mode === 'edit' ? change(() => api.updateRelease(project.id, dialog.release.id, input)) : change(() => api.addRelease(project.id, input));

  const add = (
    <Button icon={<Plus size={16} />} onClick={() => setDialog({ mode: 'create' })}>
      {t('releases.add')}
    </Button>
  );

  return (
    <SectionBody width="narrow">
      {project.releases.length === 0 ? (
        <EmptyState className="py-20" icon={<Tag size={24} />} title={t('releases.empty')} action={add} />
      ) : (
        <>
          <div className="mb-3 flex justify-end">{add}</div>
          <div className="flex flex-col gap-3">
            {project.releases.map(release => {
              const planned = release.releasedOn === null;
              const day = release.releasedOn ?? release.plannedOn;
              return (
                <Card
                  key={release.id}
                  className={cn('grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3.5 sm:p-5', planned && 'border-dashed bg-transparent shadow-none')}
                >
                  <span
                    aria-hidden="true"
                    className={cn('flex size-10 items-center justify-center rounded-xl', planned ? 'bg-muted text-ink-muted' : 'bg-accent-soft text-accent')}
                  >
                    {planned ? <CalendarClock size={18} /> : <Tag size={18} />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex min-h-10 flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h3 className="text-base font-semibold text-ink">{release.name}</h3>
                      {planned ? (
                        <Badge tone="neutral" className="border-0 bg-muted">
                          {t('releases.planned')}
                        </Badge>
                      ) : null}
                      <Badge tone="neutral">{t(`kinds.${release.kind}`)}</Badge>
                      <span className="ml-auto flex items-center gap-1">
                        {day ? <time className="text-[13px] text-ink-muted tabular-nums">{format.day(day)}</time> : null}
                        <ActionMenu
                          label={t('releases.actions', { name: release.name })}
                          triggerClassName="-mr-2 size-8"
                          actions={[
                            {
                              label: t('releases.markReleased'),
                              icon: CircleCheck,
                              onSelect: () => void change(() => api.updateRelease(project.id, release.id, { releasedOn: today(), plannedOn: null })),
                              hidden: !planned,
                            },
                            { label: t('releases.edit'), icon: Pencil, onSelect: () => setDialog({ mode: 'edit', release }) },
                            { label: t('releases.delete'), icon: Trash, danger: true, onSelect: () => setDeleting(release) },
                          ]}
                        >
                          <MoreHorizontal size={16} aria-hidden="true" />
                        </ActionMenu>
                      </span>
                    </div>
                    {release.notes ? <Markdown className="project-prose mt-1 text-sm leading-relaxed text-ink">{release.notes}</Markdown> : null}
                    {release.files.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {release.files.map(file => {
                          const viewable = release.files.filter(isViewable);
                          const at = viewable.findIndex(other => other.id === file.id);
                          return <FileChip key={file.id} file={file} onOpen={at >= 0 ? () => setViewing({ files: viewable, index: at }) : undefined} />;
                        })}
                      </div>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <ReleaseDialog state={dialog} onClose={() => setDialog(null)} onSave={save} />
      <FileViewer
        files={viewing?.files ?? []}
        index={viewing?.index ?? null}
        onIndex={index => setViewing(current => (current ? { ...current, index } : current))}
        onClose={() => setViewing(null)}
      />
      <Confirm
        open={deleting !== null}
        title={t('releases.deleteTitle')}
        confirmLabel={t('releases.delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await change(() => api.deleteRelease(project.id, deleting.id), 'deleteFailed');
          setDeleting(null);
        }}
      >
        {t.rich('releases.deleteBody', { name: deleting?.name ?? '', b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
    </SectionBody>
  );
}
