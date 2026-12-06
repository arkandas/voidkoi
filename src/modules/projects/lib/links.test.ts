import { describe, expect, it } from 'vitest';

import { linkAddress, shortAddress } from './links';

const HERE = 'https://suite.example.com';

describe('linkAddress', () => {
  it('keeps a page of the suite as its path', () => {
    expect(linkAddress('/wiki/boards/sensor', HERE)).toBe('/wiki/boards/sensor');
    expect(linkAddress('https://suite.example.com/tasks/boards/3?task=7#notes', HERE)).toBe('/tasks/boards/3?task=7#notes');
  });

  it('keeps any other web address as it is', () => {
    expect(linkAddress('  https://example.org/repo  ', HERE)).toBe('https://example.org/repo');
    expect(linkAddress('http://suite.example.com/notes', HERE)).toBe('http://suite.example.com/notes');
  });

  it('refuses what is neither', () => {
    for (const value of ['', 'example.org', '//example.org/x', 'ftp://example.org', 'javascript:alert(1)', '/has a space', 'https://']) {
      expect(linkAddress(value, HERE), value).toBeNull();
    }
  });
});

describe('shortAddress', () => {
  it('shows a site by its host and path, and a page of the suite by its path', () => {
    expect(shortAddress('https://example.org/owner/repo')).toBe('example.org/owner/repo');
    expect(shortAddress('https://example.org/')).toBe('example.org');
    expect(shortAddress('/tasks/boards/3')).toBe('/tasks/boards/3');
    expect(shortAddress('not an address')).toBe('not an address');
  });
});
