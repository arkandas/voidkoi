import { STAGES, type Day, type Stage, type StageDays } from '@/modules/projects/lib/api-types';

/** Where a stage comes in a project's life: 0 for an idea, 4 for done. */
export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export const NO_STAGE_DAYS: StageDays = { IDEA: null, DESIGN: null, BUILD: null, TEST: null, DONE: null };

/**
 * The days after a project moves to `to` on `day`. Every stage up to it keeps
 * the day it has or starts that day, and the stages after it lose theirs: a
 * project moved back to Build has not been tested yet.
 */
export function moveTo(days: StageDays, to: Stage, day: Day): StageDays {
  const target = stageIndex(to);
  const next = { ...days };
  STAGES.forEach((stage, index) => {
    if (index > target) next[stage] = null;
    else next[stage] ??= day;
  });
  // A stage never starts before the one it follows.
  let latest: Day = '';
  for (const stage of STAGES.slice(0, target + 1)) {
    if (next[stage]! > latest) latest = next[stage]!;
    next[stage] = latest;
  }
  return next;
}

export interface StageSpan {
  stage: Stage;
  from: Day;
  /** The day the next stage began. Null for the stage a project is in. */
  to: Day | null;
}

/** Each stage a project has been through, with when it began and when it gave way to the next. */
export function stageSpans(days: StageDays, stage: Stage): StageSpan[] {
  const reached = STAGES.slice(0, stageIndex(stage) + 1).filter(other => days[other] !== null);
  return reached.map((other, index) => ({
    stage: other,
    from: days[other]!,
    to: index + 1 < reached.length ? days[reached[index + 1]!]! : null,
  }));
}

/** The day a project started: the first day any of its stages has. */
export function startDay(days: StageDays): Day | null {
  for (const stage of STAGES) if (days[stage]) return days[stage];
  return null;
}
