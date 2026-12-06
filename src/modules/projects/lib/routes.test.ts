import { describe, expect, it } from 'vitest';

import { projectHref, projectOfPath, sectionOfPath } from './routes';

describe('projectHref', () => {
  it('opens a project on its overview, and each other section under its own path', () => {
    expect(projectHref(5)).toBe('/projects/5');
    expect(projectHref(5, 'overview')).toBe('/projects/5');
    expect(projectHref(5, 'parts')).toBe('/projects/5/parts');
  });
});

describe('projectOfPath', () => {
  it('finds the project a page is in', () => {
    expect(projectOfPath('/projects/12')).toBe(12);
    expect(projectOfPath('/projects/12/log')).toBe(12);
  });

  it('finds none on the app’s own places', () => {
    for (const path of ['/projects', '/projects/archive', '/projects/to-order', '/notes/12', '/projects/12abc']) expect(projectOfPath(path), path).toBeNull();
  });
});

describe('sectionOfPath', () => {
  it('names the section a path shows, the overview when it names none it knows', () => {
    expect(sectionOfPath('/projects/12')).toBe('overview');
    expect(sectionOfPath('/projects/12/files')).toBe('files');
    expect(sectionOfPath('/projects/12/article')).toBe('article');
    expect(sectionOfPath('/projects/12/settings')).toBe('overview');
  });
});
