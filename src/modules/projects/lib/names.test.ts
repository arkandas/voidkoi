import { describe, expect, it } from 'vitest';

import { cleanFileName, freeNames } from './names';

describe('cleanFileName', () => {
  it('keeps the name and drops any path before it', () => {
    expect(cleanFileName('sensor-board.kicad_pcb')).toBe('sensor-board.kicad_pcb');
    expect(cleanFileName('../../etc/passwd')).toBe('passwd');
    expect(cleanFileName('C:\\Users\\alex\\board top.jpg')).toBe('board top.jpg');
  });

  it('takes out what can’t be in a name', () => {
    expect(cleanFileName('a\u0000b\n.txt')).toBe('ab.txt');
    expect(cleanFileName('  notes.md  ')).toBe('notes.md');
    expect(cleanFileName('x'.repeat(300))).toHaveLength(255);
  });

  it('refuses a name with nothing left', () => {
    for (const value of ['', '   ', '.', '..', 'folder/', 5, null, undefined]) expect(cleanFileName(value), String(value)).toBeNull();
  });
});

describe('freeNames', () => {
  it('numbers the names that are already taken, whatever their case', () => {
    expect(freeNames(['board.jpg', 'Board.jpg', 'board.jpg', 'notes', 'notes'])).toEqual(['board.jpg', 'Board (2).jpg', 'board (3).jpg', 'notes', 'notes (2)']);
  });

  it('does not hand out a number that is a name of its own', () => {
    expect(freeNames(['a.txt', 'a (2).txt', 'a.txt'])).toEqual(['a.txt', 'a (2).txt', 'a (3).txt']);
  });
});
