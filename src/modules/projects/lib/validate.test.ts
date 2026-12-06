import { describe, expect, it } from 'vitest';

import {
  INVALID,
  dayFrom,
  dayOf,
  isDay,
  optionalDay,
  optionalLine,
  optionalText,
  parseKinds,
  parseLimit,
  parseMoney,
  parseQuantity,
  parseTags,
  parseUrl,
  toDate,
} from './validate';

describe('days', () => {
  it('accepts a real day written year-month-day', () => {
    expect(isDay('2026-12-05')).toBe(true);
    expect(isDay('2024-02-29')).toBe(true);
    for (const value of ['2026-02-30', '2026-1-5', '05/12/2026', '1969-12-31', '3000-01-01', '', 20261205, null]) expect(isDay(value), String(value)).toBe(false);
  });

  it('stores a day as its midnight in UTC and reads it back', () => {
    expect(toDate('2026-12-05').toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(dayOf(toDate('2026-12-05'))).toBe('2026-12-05');
  });

  it('takes the sender’s day, and the server’s when none is sent', () => {
    expect(dayFrom('2026-12-05')).toBe('2026-12-05');
    expect(dayFrom(undefined)).toBe(dayOf(new Date()));
    expect(dayFrom('tomorrow')).toBe(INVALID);
  });

  it('sets, clears or leaves alone an optional day', () => {
    expect(optionalDay(undefined)).toBeUndefined();
    expect(optionalDay(null)).toBeNull();
    expect(optionalDay('')).toBeNull();
    expect(optionalDay('2026-12-05')).toEqual(toDate('2026-12-05'));
    expect(optionalDay('soon')).toBe(INVALID);
  });
});

describe('text', () => {
  it('sets, empties or leaves alone an optional text', () => {
    expect(optionalText(undefined, 10)).toBeUndefined();
    expect(optionalText(null, 10)).toBe('');
    expect(optionalText('   ', 10)).toBe('');
    expect(optionalText('two\nlines', 10)).toBe('two\nlines');
    expect(optionalText('x'.repeat(11), 10)).toBe(INVALID);
    expect(optionalText(5, 10)).toBe(INVALID);
  });

  it('trims a single line', () => {
    expect(optionalLine('  a board  ', 20)).toBe('a board');
    expect(optionalLine(undefined, 20)).toBeUndefined();
    expect(optionalLine(5, 20)).toBe(INVALID);
  });
});

describe('parseKinds', () => {
  it('keeps each kind once, in their own order', () => {
    expect(parseKinds(['SOFTWARE', 'HARDWARE', 'SOFTWARE'])).toEqual(['HARDWARE', 'SOFTWARE']);
  });

  it('needs at least one, and only kinds it knows', () => {
    expect(parseKinds([])).toBe(INVALID);
    expect(parseKinds(['PAPER'])).toBe(INVALID);
    expect(parseKinds('HARDWARE')).toBe(INVALID);
  });
});

describe('parseTags', () => {
  it('writes tags in lower case with hyphens, each once', () => {
    expect(parseTags(['ESP32', 'low power', ' esp32 '])).toEqual(['esp32', 'low-power']);
    expect(parseTags([])).toEqual([]);
  });

  it('refuses an empty tag, a long one, and too many', () => {
    expect(parseTags([''])).toBe(INVALID);
    expect(parseTags(['x'.repeat(31)])).toBe(INVALID);
    expect(parseTags(Array.from({ length: 13 }, (_, index) => `tag-${index}`))).toBe(INVALID);
    expect(parseTags('esp32')).toBe(INVALID);
  });
});

describe('amounts', () => {
  it('rounds money to the decimals it is kept with', () => {
    expect(parseMoney(12.346, 2)).toBe(12.35);
    expect(parseMoney(0.00346, 4)).toBe(0.0035);
    expect(parseMoney(0, 2)).toBe(0);
  });

  it('refuses what is not an amount of zero or more', () => {
    for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY, 100_000_000, '5', null]) expect(parseMoney(value, 2), String(value)).toBe(INVALID);
  });

  it('takes whole quantities only', () => {
    expect(parseQuantity(3)).toBe(3);
    expect(parseQuantity(0)).toBe(0);
    for (const value of [2.5, -1, 1_000_001, '3', null]) expect(parseQuantity(value), String(value)).toBe(INVALID);
  });
});

describe('parseUrl', () => {
  it('takes a web address and clears with null or nothing', () => {
    expect(parseUrl('https://example.com/part?id=3')).toBe('https://example.com/part?id=3');
    expect(parseUrl('  http://example.com  ')).toBe('http://example.com');
    expect(parseUrl(null)).toBeNull();
    expect(parseUrl('')).toBeNull();
  });

  it('refuses anything a browser would run or could not open', () => {
    for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'example.com', 'https://exa mple.com', 'ftp://example.com', 5]) {
      expect(parseUrl(value), String(value)).toBe(INVALID);
    }
    expect(parseUrl(`https://example.com/${'x'.repeat(500)}`)).toBe(INVALID);
  });

  it('takes a path inside the suite only where one is allowed', () => {
    expect(parseUrl('/tasks/boards/3')).toBe(INVALID);
    expect(parseUrl('/tasks/boards/3', { internal: true })).toBe('/tasks/boards/3');
    expect(parseUrl('//example.com/phish', { internal: true })).toBe(INVALID);
    expect(parseUrl('/has a space', { internal: true })).toBe(INVALID);
  });
});

describe('parseLimit', () => {
  it('takes whole bytes above zero, and null for no limit', () => {
    expect(parseLimit(1024 ** 3)).toBe(1024 ** 3);
    expect(parseLimit(1)).toBe(1);
    expect(parseLimit(null)).toBeNull();
  });

  it('refuses anything else', () => {
    for (const value of [0, -5, 1.5, '1000', Number.MAX_SAFE_INTEGER + 2, Number.NaN, undefined, {}]) expect(parseLimit(value), String(value)).toBe(INVALID);
  });
});
