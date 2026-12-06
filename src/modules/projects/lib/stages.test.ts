import { describe, expect, it } from 'vitest';

import { NO_STAGE_DAYS, moveTo, stageIndex, stageSpans, startDay } from './stages';

describe('stageIndex', () => {
  it('counts from the idea to done', () => {
    expect(stageIndex('IDEA')).toBe(0);
    expect(stageIndex('DONE')).toBe(4);
  });
});

describe('moveTo', () => {
  it('starts every stage up to the new one on that day', () => {
    expect(moveTo(NO_STAGE_DAYS, 'BUILD', '2026-03-10')).toEqual({
      IDEA: '2026-03-10',
      DESIGN: '2026-03-10',
      BUILD: '2026-03-10',
      TEST: null,
      DONE: null,
    });
  });

  it('keeps the days of the stages already begun', () => {
    const days = { ...NO_STAGE_DAYS, IDEA: '2026-01-05', DESIGN: '2026-01-20' };
    expect(moveTo(days, 'TEST', '2026-03-01')).toEqual({
      IDEA: '2026-01-05',
      DESIGN: '2026-01-20',
      BUILD: '2026-03-01',
      TEST: '2026-03-01',
      DONE: null,
    });
  });

  it('forgets the later stages when a project moves back', () => {
    const days = { IDEA: '2026-01-05', DESIGN: '2026-01-20', BUILD: '2026-02-10', TEST: '2026-03-01', DONE: '2026-03-20' };
    expect(moveTo(days, 'BUILD', '2026-04-02')).toEqual({
      IDEA: '2026-01-05',
      DESIGN: '2026-01-20',
      BUILD: '2026-02-10',
      TEST: null,
      DONE: null,
    });
  });

  it('never starts a stage before the one it follows', () => {
    const days = { ...NO_STAGE_DAYS, IDEA: '2026-03-10' };
    expect(moveTo(days, 'BUILD', '2026-03-01')).toMatchObject({ IDEA: '2026-03-10', DESIGN: '2026-03-10', BUILD: '2026-03-10' });
  });

  it('leaves the days it was given alone', () => {
    const days = { ...NO_STAGE_DAYS, IDEA: '2026-01-05' };
    moveTo(days, 'DONE', '2026-02-01');
    expect(days).toEqual({ ...NO_STAGE_DAYS, IDEA: '2026-01-05' });
  });
});

describe('stageSpans', () => {
  it('gives each stage from the day it began to the day the next one did', () => {
    const days = { ...NO_STAGE_DAYS, IDEA: '2026-01-05', DESIGN: '2026-01-20', BUILD: '2026-02-10' };
    expect(stageSpans(days, 'BUILD')).toEqual([
      { stage: 'IDEA', from: '2026-01-05', to: '2026-01-20' },
      { stage: 'DESIGN', from: '2026-01-20', to: '2026-02-10' },
      { stage: 'BUILD', from: '2026-02-10', to: null },
    ]);
  });

  it('skips a stage with no day and stops at the stage the project is in', () => {
    const days = { ...NO_STAGE_DAYS, DESIGN: '2026-01-20', BUILD: '2026-02-10', TEST: '2026-03-01' };
    expect(stageSpans(days, 'BUILD')).toEqual([
      { stage: 'DESIGN', from: '2026-01-20', to: '2026-02-10' },
      { stage: 'BUILD', from: '2026-02-10', to: null },
    ]);
  });
});

describe('startDay', () => {
  it('is the first day any stage has', () => {
    expect(startDay({ ...NO_STAGE_DAYS, DESIGN: '2026-01-20', BUILD: '2026-02-10' })).toBe('2026-01-20');
    expect(startDay(NO_STAGE_DAYS)).toBeNull();
  });
});
