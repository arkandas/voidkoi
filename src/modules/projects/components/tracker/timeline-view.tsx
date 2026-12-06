'use client';

import { Check } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef } from 'react';

import { dayDate, dayKey, daysBetween } from '@/lib/days';
import { cn } from '@/lib/cn';
import { Thumb, useFormat } from '@/modules/projects/components/bits';
import type { Day, ProjectSummary, Stage } from '@/modules/projects/lib/api-types';
import { today as todayKey } from '@/modules/projects/lib/format';
import { projectHref } from '@/modules/projects/lib/routes';
import { stageSpans, startDay } from '@/modules/projects/lib/stages';

/** How wide a month is drawn at least. Narrower than this, the chart scrolls sideways. */
const MONTH_WIDTH = 84;

/** The stages a bar is drawn in. Done is where the bar ends. */
const BAR_STAGES: Stage[] = ['IDEA', 'DESIGN', 'BUILD', 'TEST'];
const STAGE_CLASS: Record<string, string> = { IDEA: 'stage-idea', DESIGN: 'stage-design', BUILD: 'stage-build', TEST: 'stage-test' };

/** The first day of the month `months` after the one a day is in. */
function monthFrom(day: Day, months: number): Day {
  const date = dayDate(day);
  return dayKey(new Date(date.getFullYear(), date.getMonth() + months, 1));
}

const bar = 'absolute top-1/2 h-3.5 -translate-y-1/2';

/** A bar for each project across the months: its stages so far, what is planned up to its target, and its releases. */
export function TimelineView({ projects }: { projects: ProjectSummary[] }) {
  const t = useTranslations('projects');
  const locale = useLocale();
  const format = useFormat();
  const today = todayKey();
  const scroller = useRef<HTMLDivElement>(null);

  const { from, span, months } = useMemo(() => {
    const starts = projects.flatMap(project => startDay(project.stages) ?? []);
    const ends = projects.flatMap(project => [project.target, project.stages.DONE].filter((day): day is Day => day !== null));
    let first = monthFrom([...starts, today].sort()[0]!, 0);
    const end = monthFrom([...ends, today].sort().at(-1)!, 2);
    // At least half a year, so one new project doesn't fill the chart with a single month.
    while (daysBetween(first, end) < 170) first = monthFrom(first, -1);
    const list: Array<{ start: Day; end: Day; label: string; year: number | null }> = [];
    const name = new Intl.DateTimeFormat(locale, { month: 'short' });
    for (let start = first; start < end; start = monthFrom(start, 1)) {
      const date = dayDate(start);
      list.push({
        start,
        end: monthFrom(start, 1),
        label: name.format(date).replace(/\.$/, ''),
        year: list.length === 0 || date.getMonth() === 0 ? date.getFullYear() : null,
      });
    }
    return { from: first, span: daysBetween(first, end), months: list };
  }, [projects, today, locale]);

  const at = (day: Day): number => Math.max(0, Math.min(100, (daysBetween(from, day) / span) * 100));
  const box = (start: Day, end: Day) => ({ left: `${at(start)}%`, width: `${Math.max(0, at(end) - at(start))}%` });

  // A chart wider than its window opens around today, starting at the first day of a month so no month's name is cut.
  useEffect(() => {
    const element = scroller.current;
    const line = element?.querySelector<HTMLElement>('[data-today]');
    if (!element || !line || element.scrollWidth <= element.clientWidth) return;
    const wanted = line.offsetLeft + (line.offsetParent as HTMLElement).offsetLeft - element.clientWidth * 0.7;
    const starts = [...element.querySelectorAll<HTMLElement>('[data-month]')].map(mark => mark.offsetLeft);
    element.scrollLeft = starts.findLast(start => start <= wanted) ?? 0;
  }, [months.length]);

  const rows = [...projects].sort((a, b) => (startDay(a.stages) ?? '').localeCompare(startDay(b.stages) ?? '') || a.id - b.id);
  const range = (start: Day, end: Day) => t('tracker.range', { from: format.day(start), to: format.day(end) });

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-ink-muted">
        {BAR_STAGES.map(stage => (
          <span key={stage} className="flex items-center gap-1.5">
            <span className={cn('h-2.5 w-[18px] rounded-[3px]', STAGE_CLASS[stage])} />
            {t(`stages.${stage}`)}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="stage-hold h-2.5 w-[18px] rounded-[3px]" />
          {t('tracker.onHold')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="stage-planned h-2.5 w-[18px] rounded-[3px]" />
          {t('tracker.legend.planned')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="mx-0.5 size-2 rotate-45 rounded-[1px] border-2 border-ink bg-card" />
          {t('tracker.legend.release')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-0.5 bg-danger" />
          {t('tracker.legend.today')}
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs [--name-w:9.25rem] sm:[--name-w:13.5rem]">
        <div ref={scroller} className="themed-scroll overflow-x-auto">
          <div style={{ width: `max(100%, calc(var(--name-w) + ${months.length * MONTH_WIDTH}px))` }}>
            <div className="flex h-9 border-b border-line bg-surface text-xs font-semibold text-ink-muted">
              <div className="sticky left-0 z-[3] flex w-(--name-w) shrink-0 items-center border-r border-line bg-surface px-3">{t('tracker.columns.project')}</div>
              <div className="relative flex-1">
                {months.map(month => (
                  <span key={month.start} className="absolute inset-y-0 flex items-center overflow-hidden pl-2 whitespace-nowrap" style={box(month.start, month.end)}>
                    {month.label}
                    {month.year ? <span className="ml-1 font-medium text-ink-faint">{month.year}</span> : null}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 left-(--name-w)">
                {months.map(month => (
                  <span key={month.start} data-month className="absolute inset-y-0 w-px bg-line" style={{ left: `${at(month.start)}%` }} />
                ))}
                <span data-today className="absolute inset-y-0 z-[2] -ml-px w-0.5 bg-danger" style={{ left: `${at(today)}%` }} />
              </div>

              {rows.map(project => {
                const finished = project.stages.DONE;
                const end = finished ?? today;
                const spans = stageSpans(project.stages, project.stage).filter(part => part.stage !== 'DONE');
                const planned = !finished && project.target !== null && project.target > today;
                return (
                  <Link
                    key={project.id}
                    href={projectHref(project.id)}
                    className="group flex h-12 border-b border-line text-sm last:border-b-0 focus:outline-hidden focus-visible:bg-muted"
                  >
                    <span className="sticky left-0 z-[2] flex w-(--name-w) shrink-0 items-center gap-2.5 border-r border-line bg-card px-3 font-semibold text-ink">
                      <Thumb project={project} size="sm" />
                      <span className="min-w-0 truncate">{project.name}</span>
                    </span>
                    <span className="relative flex-1 transition-colors group-hover:bg-muted/55">
                      {spans.map((part, index) => {
                        const stop = part.to ?? end;
                        const last = index === spans.length - 1;
                        const held = last && project.hold && project.hold.since > part.from && project.hold.since < stop ? project.hold.since : null;
                        const round = cn(index === 0 && 'rounded-l-full', last && !planned && !finished && 'rounded-r-full');
                        const title = `${t(`stages.${part.stage}`)}, ${range(part.from, stop)}`;
                        return held ? (
                          <span key={part.stage}>
                            <span title={title} className={cn(bar, STAGE_CLASS[part.stage], index === 0 && 'rounded-l-full')} style={box(part.from, held)} />
                            <span title={t('tracker.heldSince', { date: format.day(held) })} className={cn(bar, 'stage-hold', !planned && 'rounded-r-full')} style={box(held, stop)} />
                          </span>
                        ) : (
                          <span key={part.stage} title={title} className={cn(bar, STAGE_CLASS[part.stage], round)} style={box(part.from, stop)} />
                        );
                      })}
                      {planned ? (
                        <span
                          title={t('tracker.targetOn', { date: format.day(project.target!) })}
                          className={cn(bar, 'stage-planned rounded-r-full !border-l-0')}
                          style={box(today, project.target!)}
                        />
                      ) : null}
                      {project.released.map(release => (
                        <span
                          key={`${release.name}-${release.day}`}
                          title={`${release.name}, ${format.day(release.day)}`}
                          className="absolute top-1/2 z-[1] size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] border-2 border-ink bg-card"
                          style={{ left: `${at(release.day)}%` }}
                        />
                      ))}
                      {finished ? (
                        <span
                          title={t('tracker.finished', { date: format.day(finished) })}
                          className="absolute top-1/2 z-[1] flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-success text-card"
                          style={{ left: `${at(finished)}%` }}
                        >
                          <Check size={12} strokeWidth={2.75} aria-hidden="true" />
                        </span>
                      ) : null}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
