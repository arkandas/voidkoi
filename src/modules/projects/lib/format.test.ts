import { afterEach, describe, expect, it } from 'vitest';

import { dayOfMoment, formatDay, formatWeekday, today } from './format';

const systemZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = systemZone;
});

const NOW = new Date(2026, 5, 1);

describe('formatDay', () => {
  it('leaves the year out when it is this one', () => {
    expect(formatDay('2026-12-05', 'en', NOW)).toBe('Dec 5');
    expect(formatDay('2026-12-05', 'es', NOW)).toBe('5 dic');
    expect(formatDay('2025-12-05', 'en', NOW)).toBe('Dec 5, 2025');
  });

  it('shows the day that was picked, in any time zone', () => {
    for (const zone of ['America/Los_Angeles', 'Europe/Madrid', 'Pacific/Auckland']) {
      process.env.TZ = zone;
      expect(formatDay('2026-12-05', 'en', new Date(2026, 5, 1)), zone).toBe('Dec 5');
    }
  });
});

describe('formatWeekday', () => {
  it('names the weekday, with a capital in every language', () => {
    expect(formatWeekday('2026-12-05', 'en', NOW)).toBe('Saturday, Dec 5');
    expect(formatWeekday('2026-12-05', 'es', NOW)).toBe('Sábado, 5 dic');
  });
});

describe('today and dayOfMoment', () => {
  it('are the day where the reader is', () => {
    process.env.TZ = 'Pacific/Auckland';
    expect(dayOfMoment('2026-12-05T20:00:00.000Z')).toBe('2026-12-06');
    process.env.TZ = 'America/Los_Angeles';
    expect(dayOfMoment('2026-12-05T02:00:00.000Z')).toBe('2026-12-04');
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
