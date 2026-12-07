import { describe, expect, it } from 'vitest';

import { miniatureOf, readsAsPicture, servedAs } from './serving';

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

describe('miniatureOf', () => {
  it('is the copy kept beside a photo', () => {
    expect(miniatureOf('image/jpeg', true)).toBe('stored');
    expect(miniatureOf('image/png', true)).toBe('stored');
  });

  it('is the file itself for an SVG, which the server never draws', () => {
    expect(miniatureOf('image/svg+xml', false)).toBe('itself');
    expect(miniatureOf('IMAGE/SVG+XML', false)).toBe('itself');
  });

  it('is nothing for a file with no picture of itself', () => {
    expect(miniatureOf('image/jpeg', false)).toBeNull();
    expect(miniatureOf('application/pdf', false)).toBeNull();
    expect(miniatureOf('text/html', false)).toBeNull();
    expect(miniatureOf(null, false)).toBeNull();
  });

  it('goes out as its file does: a picture in a page, a download at its own address', () => {
    expect(servedAs('image/svg+xml', 'front-panel.svg', false)).toEqual({ type: 'image/svg+xml', inline: false });
  });
});

describe('readsAsPicture', () => {
  it('reads the photos a browser shows', () => {
    for (const format of ['jpeg', 'png', 'webp', 'gif', 'tiff']) expect(readsAsPicture(format)).toBe(true);
  });

  it('reads an AVIF file, which sharp calls heif', () => {
    expect(readsAsPicture('heif')).toBe(true);
    expect(readsAsPicture('avif')).toBe(true);
  });

  it('never reads an SVG or anything it has no name for', () => {
    expect(readsAsPicture('svg')).toBe(false);
    expect(readsAsPicture('pdf')).toBe(false);
    expect(readsAsPicture(undefined)).toBe(false);
  });
});
