'use client';

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Calendar, CircleCheck, Flag, Pause, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { Cover, KindIcons, ProgressBar, useFormat } from '@/modules/projects/components/bits';
import { STAGES, type ProjectSummary, type Stage } from '@/modules/projects/lib/api-types';
import { projectHref } from '@/modules/projects/lib/routes';

/** A project on the board: its picture, its name, what comes next and how far along it is. */
function BoardCard({ project, overlay = false }: { project: ProjectSummary; overlay?: boolean }) {
  const t = useTranslations('projects.tracker');
  const format = useFormat();
  const { total, done, next } = project.progress;

  let line: ReactNode = null;
  if (project.hold) {
    line = (
      <>
        <Pause size={13} aria-hidden="true" className="mt-[3px] shrink-0" />
        <span>{project.hold.reason || t('onHold')}</span>
      </>
    );
  } else if (project.stage === 'DONE' && project.stages.DONE) {
    line = (
      <>
        <CircleCheck size={13} aria-hidden="true" className="mt-[3px] shrink-0" />
        <span>{t('finished', { date: format.day(project.stages.DONE) })}</span>
      </>
    );
  } else if (next) {
    line = (
      <>
        <Flag size={13} aria-hidden="true" className="mt-[3px] shrink-0" />
        <span>{next.title}</span>
      </>
    );
  } else if (project.summary) {
    line = <span>{project.summary}</span>;
  }

  return (
    <article className={cn('project-card overflow-hidden rounded-xl border transition-shadow duration-200', overlay && 'shadow-xl ring-1 ring-accent/40')}>
      {project.cover ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <Cover project={project} />
        </div>
      ) : null}
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-sm leading-snug font-semibold break-words text-ink">{project.name}</h3>
          <KindIcons kinds={project.kinds} className="mt-0.5" />
        </div>
        {line ? <p className="flex items-start gap-1.5 text-[13px] leading-normal text-ink-muted">{line}</p> : null}
        {total > 0 ? (
          <div className="flex items-center gap-2 text-xs font-medium text-ink-muted tabular-nums">
            <ProgressBar value={done / total} />
            <span>
              {done}/{total}
            </span>
            {project.target && project.stage !== 'DONE' ? (
              <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                <Calendar size={12} aria-hidden="true" />
                {format.day(project.target)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function DraggableCard({ project, justDragged }: { project: ProjectSummary; justDragged: { current: boolean } }) {
  const router = useRouter();
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: project.id, data: { project } });
  const open = (): void => {
    // The click that ends a drag is not a click on the card.
    if (!justDragged.current) router.push(projectHref(project.id));
  };
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={event => {
        if (event.key === 'Enter') open();
      }}
      className={cn(
        'cursor-grab touch-manipulation rounded-xl select-none focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 active:cursor-grabbing',
        isDragging && 'opacity-40',
      )}
    >
      <BoardCard project={project} />
    </div>
  );
}

function Column({
  stage,
  projects,
  justDragged,
  onNew,
}: {
  stage: Stage;
  projects: ProjectSummary[];
  justDragged: { current: boolean };
  onNew(stage: Stage): void;
}) {
  const t = useTranslations('projects');
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const name = t(`stages.${stage}`);
  return (
    <section
      ref={setNodeRef}
      aria-label={name}
      className={cn(
        'flex w-[86%] max-w-[330px] min-w-[250px] shrink-0 snap-start flex-col rounded-xl border transition-colors duration-200',
        'sm:w-auto sm:max-w-none sm:min-w-[184px] sm:flex-1',
        isOver ? 'border-accent bg-accent-soft ring-2 ring-accent/25' : 'border-line bg-canvas',
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 pt-2 pr-1.5 pb-0.5 pl-3">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-bold text-ink">
          <span className="truncate">{name}</span>
          <span className="min-w-5 shrink-0 rounded-full bg-muted px-1.5 text-center text-[11px] leading-5 font-semibold text-ink-muted tabular-nums">
            {projects.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => onNew(stage)}
          title={t('tracker.newIn', { stage: name })}
          aria-label={t('tracker.newIn', { stage: name })}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25 sm:size-8"
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="flex min-h-[120px] flex-col gap-2 px-2.5 pt-1.5 pb-2.5">
        {projects.map(project => (
          <DraggableCard key={project.id} project={project} justDragged={justDragged} />
        ))}
        {projects.length === 0 ? (
          <div
            className={cn(
              'flex min-h-[104px] items-center justify-center rounded-lg border-2 border-dashed text-sm font-medium transition-colors duration-200',
              isOver ? 'border-accent text-accent' : 'border-line-strong text-ink-faint',
            )}
          >
            {t('tracker.dropHere')}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** A column for each stage. Dragging a project to another column moves it to that stage. */
export function BoardView({ projects, onMove, onNew }: { projects: ProjectSummary[]; onMove(project: ProjectSummary, stage: Stage): void; onNew(stage: Stage): void }) {
  const t = useTranslations('projects');
  const [dragged, setDragged] = useState<ProjectSummary | null>(null);
  const justDragged = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const accessibility = useMemo(() => {
    const name = (id: unknown) => projects.find(project => project.id === id)?.name ?? '';
    const stage = (id: unknown) => t(`stages.${id as Stage}`);
    const announcements: Announcements = {
      onDragStart: ({ active }) => t('drag.pickedUp', { name: name(active.id) }),
      onDragOver: ({ active, over }) => (over ? t('drag.over', { name: name(active.id), stage: stage(over.id) }) : undefined),
      onDragEnd: ({ active, over }) => (over ? t('drag.dropped', { name: name(active.id), stage: stage(over.id) }) : t('drag.canceled', { name: name(active.id) })),
      onDragCancel: ({ active }) => t('drag.canceled', { name: name(active.id) }),
    };
    return { announcements, screenReaderInstructions: { draggable: t('drag.instructions') } };
  }, [projects, t]);

  const onDragStart = (event: DragStartEvent): void => {
    justDragged.current = true;
    setDragged((event.active.data.current as { project: ProjectSummary } | undefined)?.project ?? null);
  };

  const settle = (): void => {
    setDragged(null);
    window.setTimeout(() => {
      justDragged.current = false;
    }, 0);
  };

  const onDragEnd = (event: DragEndEvent): void => {
    const project = (event.active.data.current as { project: ProjectSummary } | undefined)?.project;
    const stage = event.over?.id as Stage | undefined;
    settle();
    if (project && stage && stage !== project.stage) onMove(project, stage);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} accessibility={accessibility} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={settle}>
      <div className="scrollbar-hidden -mx-3 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-3 pb-3 sm:mx-0 sm:snap-none sm:px-0">
        {STAGES.map(stage => (
          <Column key={stage} stage={stage} projects={projects.filter(project => project.stage === stage)} justDragged={justDragged} onNew={onNew} />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged ? (
          <div className="rotate-2 cursor-grabbing">
            <BoardCard project={dragged} overlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
