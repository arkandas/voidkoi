import { describe, expect, it } from 'vitest';

import config from './next.config.ts';

const rules = await config.headers!();

/** Whether a rule's source takes a path. Sources here are either every path or a group Next reads as an expression. */
function takes(source: string, path: string): boolean {
  return source === '/:path*' || new RegExp(`^${source}$`).test(path);
}

function valuesOf(key: string, path: string): string[] {
  return rules.filter(rule => takes(rule.source, path)).flatMap(rule => rule.headers.filter(header => header.key === key).map(header => header.value));
}

describe('the headers every response gets', () => {
  it('keep other sites from framing a page', () => {
    for (const path of ['/', '/notes', '/projects/2/files', '/s/abc', '/wiki/home', '/apiary']) {
      expect(valuesOf('Content-Security-Policy', path), path).toEqual(["frame-ancestors 'self'"]);
      expect(valuesOf('X-Frame-Options', path), path).toEqual(['SAMEORIGIN']);
    }
  });

  it('leave the policy of an API response to its route, which a header set here would replace', () => {
    for (const path of ['/api/files/items/1/content', '/api/files/s/token/items/1/content', '/api/projects/files/2', '/api/talk/files/x', '/api/me']) {
      expect(valuesOf('Content-Security-Policy', path), path).toEqual([]);
    }
  });

  it('still keep an API response out of other sites’ frames and from being read as another type', () => {
    for (const path of ['/api/files/items/1/content', '/api/projects/files/2']) {
      expect(valuesOf('X-Frame-Options', path), path).toEqual(['SAMEORIGIN']);
      expect(valuesOf('X-Content-Type-Options', path), path).toEqual(['nosniff']);
    }
  });
});
