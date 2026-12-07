import { describe, expect, it } from 'vitest';

import { FILE_GROUPS, fileGroup, hasMiniature, isAudio, isDrawing, isPicture, isVideo, isViewable } from './file-groups';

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
    expect(isPicture({ mime: 'image/svg+xml', thumbnail: true })).toBe(true);
    expect(isPicture({ mime: 'image/svg+xml', thumbnail: false })).toBe(false);
    expect(isPicture({ mime: 'video/mp4', thumbnail: true })).toBe(false);
    expect(isPicture({ mime: null, thumbnail: true })).toBe(false);
  });
});

describe('isDrawing', () => {
  it('is an SVG, whatever case its type came in', () => {
    expect(isDrawing({ mime: 'image/svg+xml' })).toBe(true);
    expect(isDrawing({ mime: 'IMAGE/SVG+XML' })).toBe(true);
  });

  it('is no photo and no other file', () => {
    expect(isDrawing({ mime: 'image/png' })).toBe(false);
    expect(isDrawing({ mime: 'application/pdf' })).toBe(false);
    expect(isDrawing({ mime: null })).toBe(false);
  });
});

describe('isVideo', () => {
  it('is a film, by its type', () => {
    expect(isVideo({ mime: 'video/mp4', name: 'first-boot.mp4' })).toBe(true);
    expect(isVideo({ mime: 'video/x-matroska', name: 'bench.mkv' })).toBe(true);
  });

  it('is no picture, no song and no other file', () => {
    expect(isVideo({ mime: 'image/gif', name: 'loop.gif' })).toBe(false);
    expect(isVideo({ mime: 'audio/mpeg', name: 'beep.mp3' })).toBe(false);
    expect(isVideo({ mime: null, name: 'README' })).toBe(false);
  });
});

describe('isViewable', () => {
  it('is a picture to look at or a video to play', () => {
    expect(isViewable({ mime: 'image/jpeg', name: 'bench.jpg', thumbnail: true })).toBe(true);
    expect(isViewable({ mime: 'image/svg+xml', name: 'panel.svg', thumbnail: true })).toBe(true);
    expect(isViewable({ mime: 'video/mp4', name: 'boot.mp4', thumbnail: true })).toBe(true);
  });

  it('is a video even when the server made no frame of it', () => {
    expect(isViewable({ mime: 'video/x-msvideo', name: 'old.avi', thumbnail: false })).toBe(true);
  });

  it('is a sound to play', () => {
    expect(isAudio({ mime: 'audio/mpeg', name: 'beep.mp3' })).toBe(true);
    expect(isAudio({ mime: 'video/mp4', name: 'boot.mp4' })).toBe(false);
    expect(isViewable({ mime: 'audio/mpeg', name: 'beep.mp3', thumbnail: false })).toBe(true);
    expect(isViewable({ mime: 'audio/aiff', name: 'tone.aiff', thumbnail: false })).toBe(true);
  });

  it('is no file the page has no way to show', () => {
    expect(isViewable({ mime: 'image/jpeg', name: 'broken.jpg', thumbnail: false })).toBe(false);
    expect(isViewable({ mime: 'application/pdf', name: 'datasheet.pdf', thumbnail: false })).toBe(false);
    expect(isViewable({ mime: 'application/octet-stream', name: 'firmware.uf2', thumbnail: false })).toBe(false);
  });
});

describe('hasMiniature', () => {
  it('is a picture, or a video the server made a frame of', () => {
    expect(hasMiniature({ mime: 'image/png', name: 'pcb.png', thumbnail: true })).toBe(true);
    expect(hasMiniature({ mime: 'video/mp4', name: 'boot.mp4', thumbnail: true })).toBe(true);
  });

  it('is no video without a frame, and no sound', () => {
    expect(hasMiniature({ mime: 'video/mp4', name: 'boot.mp4', thumbnail: false })).toBe(false);
    expect(hasMiniature({ mime: 'audio/mpeg', name: 'beep.mp3', thumbnail: false })).toBe(false);
  });
});
