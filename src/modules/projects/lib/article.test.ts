import { describe, expect, it } from 'vitest';

import { articleFileIds, exportArticle, mediaName, wordCount } from './article';

describe('articleFileIds', () => {
  it('lists each file once, in the order it comes up', () => {
    const content = '![a](/api/projects/files/12) and ![b](/api/projects/files/7/thumb), then [again](/api/projects/files/12?download=1)';
    expect(articleFileIds(content)).toEqual([12, 7]);
  });

  it('finds none in an article without files', () => {
    expect(articleFileIds('Plain text with a [link](https://example.com/api/other/3).')).toEqual([]);
  });
});

describe('mediaName', () => {
  it('writes a name any site and any disk takes', () => {
    expect(mediaName('Board top (v2).JPG')).toBe('board-top-v2.jpg');
    expect(mediaName('Diseño PCB.png')).toBe('diseno-pcb.png');
    expect(mediaName('README')).toBe('readme');
    expect(mediaName('.env')).toBe('env');
    expect(mediaName('???.png')).toBe('file.png');
  });
});

describe('exportArticle', () => {
  const files = [
    { id: 3, name: 'Board top.JPG' },
    { id: 4, name: 'first boot.mp4' },
  ];

  it('puts the title first and points every file at media/', () => {
    const content = 'Intro.\n\n![Board](/api/projects/files/3)\n\n<video src="/api/projects/files/4" controls></video>\n\n![Again](/api/projects/files/3/thumb)\n';
    expect(exportArticle('Weather station', content, files)).toEqual({
      markdown: '# Weather station\n\nIntro.\n\n![Board](media/board-top.jpg)\n\n<video src="media/first-boot.mp4" controls></video>\n\n![Again](media/board-top.jpg)\n',
      media: [
        { id: 3, path: 'media/board-top.jpg' },
        { id: 4, path: 'media/first-boot.mp4' },
      ],
    });
  });

  it('rewrites a file named by its whole address too', () => {
    const { markdown } = exportArticle('', '![Board](https://suite.example.com/api/projects/files/3)', files);
    expect(markdown).toBe('![Board](media/board-top.jpg)\n');
  });

  it('numbers two files that would get the same name', () => {
    const { media } = exportArticle('', '![a](/api/projects/files/1) ![b](/api/projects/files/2)', [
      { id: 1, name: 'photo.jpg' },
      { id: 2, name: 'Photo.JPG' },
    ]);
    expect(media).toEqual([
      { id: 1, path: 'media/photo.jpg' },
      { id: 2, path: 'media/photo-2.jpg' },
    ]);
  });

  it('leaves alone a file the project no longer has', () => {
    expect(exportArticle('', '![gone](/api/projects/files/99)', files)).toEqual({ markdown: '![gone](/api/projects/files/99)\n', media: [] });
  });

  it('does not repeat a title the text already starts with', () => {
    expect(exportArticle('Weather station', '# A week of weather\n\nText.', []).markdown).toBe('# A week of weather\n\nText.\n');
    expect(exportArticle('  ', 'Text.', []).markdown).toBe('Text.\n');
  });
});

describe('wordCount', () => {
  it('counts words and skips the marks of Markdown', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('Hello world')).toBe(2);
    expect(wordCount('# Heading\n\n- one\n- two')).toBe(3);
    expect(wordCount('a - b')).toBe(2);
  });

  it('counts a link by the words it shows and skips code blocks', () => {
    expect(wordCount('Read [the docs](https://example.com/a/b) first')).toBe(4);
    expect(wordCount('One two\n\n```js\nconst a = 1;\n```\n\nthree')).toBe(3);
  });
});
