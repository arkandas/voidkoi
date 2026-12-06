import { describe, expect, it } from 'vitest';

import { servedAs } from './serving';

describe('servedAs', () => {
  it('shows pictures, films and PDFs at their own address', () => {
    expect(servedAs('image/jpeg', 'board.jpg', false)).toEqual({ type: 'image/jpeg', inline: true });
    expect(servedAs('video/mp4', 'boot.mp4', false)).toEqual({ type: 'video/mp4', inline: true });
    expect(servedAs('application/pdf', 'schematic.pdf', false)).toEqual({ type: 'application/pdf', inline: true });
  });

  it('never shows an SVG at its own address, where its script would run', () => {
    expect(servedAs('image/svg+xml', 'logo.svg', false)).toEqual({ type: 'image/svg+xml', inline: false });
    expect(servedAs('IMAGE/SVG+XML', 'logo.png', false).inline).toBe(false);
  });

  it('sends HTML and other text as plain text', () => {
    expect(servedAs('text/html', 'page.html', false)).toEqual({ type: 'text/plain; charset=utf-8', inline: true });
    expect(servedAs('application/javascript', 'main.js', false).type).toBe('text/plain; charset=utf-8');
  });

  it('downloads what the browser has no way to show, and anything asked for as a download', () => {
    expect(servedAs('application/octet-stream', 'firmware.uf2', false)).toEqual({ type: 'application/octet-stream', inline: false });
    expect(servedAs('image/jpeg', 'board.jpg', true)).toEqual({ type: 'application/octet-stream', inline: false });
  });
});
