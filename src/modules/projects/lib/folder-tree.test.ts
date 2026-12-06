import { describe, expect, it } from 'vitest';

import { MAX_FOLDER_DEPTH, inTreeOrder, levelsUnder, pathTo, sameName, splitFolderPath, withDescendants } from './folder-tree';

/**
 * Production
 *   Gerbers
 *     Drill
 *   Assembly
 * Photos
 */
const folders = [
  { id: 2, parentId: 1, name: 'Assembly' },
  { id: 3, parentId: 1, name: 'Gerbers' },
  { id: 4, parentId: 3, name: 'Drill' },
  { id: 5, parentId: null, name: 'Photos' },
  { id: 1, parentId: null, name: 'Production' },
];

describe('withDescendants', () => {
  it('takes a folder with every folder inside it, however deep', () => {
    expect([...withDescendants(folders, 1)].sort()).toEqual([1, 2, 3, 4]);
    expect([...withDescendants(folders, 3)].sort()).toEqual([3, 4]);
    expect([...withDescendants(folders, 5)]).toEqual([5]);
  });
});

describe('pathTo', () => {
  it('goes from the top down to the folder', () => {
    expect(pathTo(folders, 4).map(folder => folder.name)).toEqual(['Production', 'Gerbers', 'Drill']);
    expect(pathTo(folders, 5).map(folder => folder.name)).toEqual(['Photos']);
  });

  it('is empty for the top and for a folder that isn’t there', () => {
    expect(pathTo(folders, null)).toEqual([]);
    expect(pathTo(folders, 99)).toEqual([]);
  });

  it('stops when the parents go in a circle', () => {
    const circle = [
      { id: 1, parentId: 2 },
      { id: 2, parentId: 1 },
    ];
    expect(pathTo(circle, 1).length).toBeLessThanOrEqual(circle.length);
  });
});

describe('inTreeOrder', () => {
  it('lists each folder before what is inside it, with how deep it sits', () => {
    expect(inTreeOrder(folders).map(({ folder, depth }) => [folder.name, depth])).toEqual([
      ['Photos', 0],
      ['Production', 0],
      ['Assembly', 1],
      ['Gerbers', 1],
      ['Drill', 2],
    ]);
  });
});

describe('levelsUnder', () => {
  it('counts the levels of folders inside one', () => {
    expect(levelsUnder(folders, 1)).toBe(2);
    expect(levelsUnder(folders, 3)).toBe(1);
    expect(levelsUnder(folders, 5)).toBe(0);
  });
});

describe('splitFolderPath', () => {
  it('reads the names of a path', () => {
    expect(splitFolderPath('Production/Gerbers')).toEqual(['Production', 'Gerbers']);
    expect(splitFolderPath('/Production//Gerbers/')).toEqual(['Production', 'Gerbers']);
    expect(splitFolderPath(' Board rev B ')).toEqual(['Board rev B']);
  });

  it('is empty for no path', () => {
    for (const path of ['', null, undefined]) expect(splitFolderPath(path)).toEqual([]);
  });

  it('refuses a part that can’t be a name, and a path deeper than folders nest', () => {
    expect(splitFolderPath('Production/../secrets')).toBeNull();
    expect(splitFolderPath('Production/.')).toBeNull();
    expect(splitFolderPath(5)).toBeNull();
    expect(splitFolderPath(Array.from({ length: MAX_FOLDER_DEPTH + 1 }, (_, index) => `f${index}`).join('/'))).toBeNull();
    expect(splitFolderPath(Array.from({ length: MAX_FOLDER_DEPTH }, (_, index) => `f${index}`).join('/'))).toHaveLength(MAX_FOLDER_DEPTH);
  });
});

describe('sameName', () => {
  it('tells no difference by case, or by how an accent is stored', () => {
    expect(sameName('Gerbers', 'gerbers')).toBe(true);
    expect(sameName('Señal'.normalize('NFD'), 'señal'.normalize('NFC'))).toBe(true);
    expect(sameName('Gerbers', 'Gerber')).toBe(false);
  });
});
