'use client';

import { Flag, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button, Card, Confirm, EmptyState } from '@/components/ui';
import { ProgressBar } from '@/modules/projects/components/bits';
import { api } from '@/modules/projects/lib/api';
import type { MilestoneDto, Stage } from '@/modules/projects/lib/api-types';
import { today } from '@/modules/projects/lib/format';
import { stageIndex } from '@/modules/projects/lib/stages';

import { MILESTONE_STAGES, MilestoneDialog, type MilestoneDialogState } from './milestone-dialog';
import { MilestoneRow } from './milestone-row';
import { useProject } from './project-context';
import { SectionBody } from './section';

/** Ticking a milestone, wherever a list of them shows. */
export function useToggleMilestone(): (milestone: MilestoneDto) => void {
  const { project, change } = useProject();
  return milestone => void change(() => api.updateMilestone(project.id, milestone.id, { done: milestone.doneOn === null, day: today() }));
}

/** What a project has to reach, stage by stage. */
export function Milestones() {
  const t = useTranslations('projects');
  const { project, change } = useProject();
  const toggle = useToggleMilestone();
  const [dialog, setDialog] = useState<MilestoneDialogState>(null);
  const [deleting, setDeleting] = useState<MilestoneDto | null>(null);

  // A new milestone goes to the stage the project is in, or to the first one that can have any.
  const here: Stage = stageIndex(project.stage) >= 1 ? project.stage : 'DESIGN';

  const save = (input: Parameters<typeof api.addMilestone>[1]): Promise<boolean> =>
    dialog?.mode === 'edit' ? change(() => api.updateMilestone(project.id, dialog.milestone.id, input)) : change(() => api.addMilestone(project.id, input));

  const dialogs = (
    <>
      <MilestoneDialog state={dialog} onClose={() => setDialog(null)} onSave={save} />
      <Confirm
        open={deleting !== null}
        title={t('milestones.deleteTitle')}
        confirmLabel={t('milestones.delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await change(() => api.deleteMilestone(project.id, deleting.id), 'deleteFailed');
          setDeleting(null);
        }}
      >
        {t.rich('milestones.deleteBody', { title: deleting?.title ?? '', b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
    </>
  );

  if (project.milestones.length === 0) {
    return (
      <SectionBody width="narrow">
        <EmptyState
          className="py-20"
          icon={<Flag size={24} />}
          title={t('milestones.empty')}
          action={
            <Button icon={<Plus size={16} />} onClick={() => setDialog({ mode: 'create', stage: here })}>
              {t('milestones.add')}
            </Button>
          }
        />
        {dialogs}
      </SectionBody>
    );
  }

  return (
    <SectionBody width="narrow">
      <div className="mb-3 flex justify-end">
        <Button icon={<Plus size={16} />} onClick={() => setDialog({ mode: 'create', stage: here })}>
          {t('milestones.add')}
        </Button>
      </div>
      <div className="flex flex-col gap-4">
        {MILESTONE_STAGES.map(stage => {
          const items = project.milestones.filter(milestone => milestone.stage === stage);
          if (items.length === 0) return null;
          const done = items.filter(milestone => milestone.doneOn !== null).length;
          return (
            <Card key={stage} className="sm:p-5">
              <div className="mb-2 flex min-h-7 items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-ink">{t(`stages.${stage}`)}</h2>
                <span className="flex w-36 items-center gap-2.5 text-[13px] whitespace-nowrap text-ink-muted tabular-nums">
                  <ProgressBar value={done / items.length} />
                  {t('milestones.count', { done, total: items.length })}
                </span>
              </div>
              <ul>
                {items.map(milestone => (
                  <MilestoneRow
                    key={milestone.id}
                    milestone={milestone}
                    onToggle={toggle}
                    onEdit={item => setDialog({ mode: 'edit', milestone: item })}
                    onDelete={setDeleting}
                  />
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setDialog({ mode: 'create', stage })}
                className="-mx-2 mt-2 -mb-1.5 flex h-9 w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 text-sm font-medium text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                <Plus size={16} aria-hidden="true" />
                {t('milestones.add')}
              </button>
            </Card>
          );
        })}
      </div>
      {dialogs}
    </SectionBody>
  );
}
