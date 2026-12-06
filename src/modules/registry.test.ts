import { describe, expect, it } from 'vitest';

import { APPS, APP_IDS, allAppKeys, appOfPath, cleanAppKeys, enabledApps, keepsAPart, offKey, uses } from './registry';

describe('the apps', () => {
  it('are the ones the suite has ids for, each once', () => {
    expect(APPS.map(app => app.id).sort()).toEqual([...APP_IDS].sort());
    expect(new Set(APPS.map(app => app.href)).size).toBe(APPS.length);
  });

  it('start a new account with all of them, in the suite’s order', () => {
    expect(allAppKeys()).toEqual(APPS.map(app => app.id));
  });
});

describe('cleanAppKeys', () => {
  it('keeps the apps in the order the account put them', () => {
    expect(cleanAppKeys(['wiki', 'notes', 'files'])).toEqual(['wiki', 'notes', 'files']);
    expect(cleanAppKeys(['projects', 'talk', 'notes'])).toEqual(['projects', 'talk', 'notes']);
  });

  it('puts the parts left out after the apps, whatever order they came in', () => {
    expect(cleanAppKeys([offKey('tasks', 'stickies'), 'tasks', 'notes'])).toEqual(['tasks', 'notes', offKey('tasks', 'stickies')]);
  });

  it('drops what it doesn’t know, what is repeated, and parts of apps not in use', () => {
    expect(cleanAppKeys(['notes', 'reader', 'notes', 5, null, offKey('tasks', 'stickies'), '-notes.nothing'])).toEqual(['notes']);
  });
});

describe('enabledApps', () => {
  it('lists the account’s apps in its own order', () => {
    expect(enabledApps(['talk', 'notes', offKey('tasks', 'stickies'), 'tasks']).map(app => app.id)).toEqual(['talk', 'notes', 'tasks']);
    expect(enabledApps([])).toEqual([]);
  });
});

describe('uses and keepsAPart', () => {
  it('know an app is in use, and which of its parts', () => {
    const keys = ['tasks', offKey('tasks', 'stickies')];
    expect(uses(keys, 'tasks')).toBe(true);
    expect(uses(keys, 'tasks', 'boards')).toBe(true);
    expect(uses(keys, 'tasks', 'stickies')).toBe(false);
    expect(uses(keys, 'notes')).toBe(false);
  });

  it('want at least one part of an app that has parts', () => {
    const tasks = APPS.find(app => app.id === 'tasks')!;
    expect(keepsAPart(['tasks', offKey('tasks', tasks.subApps[0]!.id)])).toBe(true);
    expect(keepsAPart(['tasks', ...tasks.subApps.map(sub => offKey('tasks', sub.id))])).toBe(false);
    expect(keepsAPart(['notes', 'projects'])).toBe(true);
  });
});

describe('appOfPath', () => {
  it('finds the app a page belongs to', () => {
    expect(appOfPath('/projects/12/parts')?.id).toBe('projects');
    expect(appOfPath('/notes')?.id).toBe('notes');
    expect(appOfPath('/settings')).toBeNull();
    expect(appOfPath('/notesy')).toBeNull();
  });
});
