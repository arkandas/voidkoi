import { describe, expect, it } from 'vitest';

import { FILE_GROUPS, fileGroup, isPicture } from './file-groups';

describe('fileGroup', () => {
  it('puts boards, drawings and models with the design files, whatever type they came with', () => {
    expect(fileGroup('sensor-board.kicad_pcb', null)).toBe('design');
    expect(fileGroup('enclosure.STEP', 'application/octet-stream')).toBe('design');
    expect(fileGroup('front-panel.svg', 'image/svg+xml')).toBe('design');
    expect(fileGroup('gerbers.GTL', 'text/plain')).toBe('design');
  });

  it('puts what goes onto a chip with the firmware', () => {
    expect(fileGroup('firmware-1.2.0.uf2', null)).toBe('firmware');
    expect(fileGroup('bootloader.hex', 'text/plain')).toBe('firmware');
  });

  it('tells pictures and films from the rest by their type or their name', () => {
    expect(fileGroup('bench.jpg', 'image/jpeg')).toBe('photos');
    expect(fileGroup('bench.jpg', null)).toBe('photos');
    expect(fileGroup('first-boot.mp4', 'video/mp4')).toBe('videos');
    expect(fileGroup('datasheet.pdf', 'application/pdf')).toBe('documents');
    expect(fileGroup('README', null)).toBe('documents');
    expect(fileGroup('.gitignore', null)).toBe('documents');
  });

  it('only answers with a group the page shows', () => {
    for (const name of ['a.zip', 'b.step', 'c.uf2', 'd.png', 'e.mov', 'f']) expect(FILE_GROUPS).toContain(fileGroup(name, null));
  });
});

describe('isPicture', () => {
  it('is a picture that has a thumbnail to show', () => {
    expect(isPicture({ mime: 'image/jpeg', thumbnail: true })).toBe(true);
    expect(isPicture({ mime: 'image/svg+xml', thumbnail: false })).toBe(false);
    expect(isPicture({ mime: 'video/mp4', thumbnail: true })).toBe(false);
    expect(isPicture({ mime: null, thumbnail: true })).toBe(false);
  });
});
