import { EditorSelection, EditorState, type Transaction } from '@codemirror/state';
import { describe, expect, it } from 'vitest';

import { codeBlock, cycleHeading, fileMarkdown, insertBlock, link, table, toggleLinePrefix, toggleWrap } from './editor-commands';

/** A document with a selection from `from` to `to`, or a cursor at `from`. */
function at(doc: string, from: number, to = from): EditorState {
  return EditorState.create({ doc, selection: EditorSelection.single(from, to) });
}

/** The text after a command, with what it left selected. */
function result(transaction: Transaction) {
  const { doc, selection } = transaction.state;
  return { text: doc.toString(), selected: doc.sliceString(selection.main.from, selection.main.to), cursor: selection.main.head };
}

describe('toggleWrap', () => {
  it('wraps the selection and keeps it selected', () => {
    expect(result(toggleWrap(at('hello world', 6, 11), '**'))).toMatchObject({ text: 'hello **world**', selected: 'world' });
  });

  it('wraps the word the cursor is in', () => {
    expect(result(toggleWrap(at('hello world', 2), '_')).text).toBe('_hello_ world');
  });

  it('takes the marks off again', () => {
    expect(result(toggleWrap(at('hello **world**', 8, 13), '**'))).toMatchObject({ text: 'hello world', selected: 'world' });
  });
});

describe('toggleLinePrefix', () => {
  it('starts every selected line with the marker, and takes it off when they all have it', () => {
    expect(result(toggleLinePrefix(at('one\ntwo', 0, 7), '- ')).text).toBe('- one\n- two');
    expect(result(toggleLinePrefix(at('- one\n- two', 0, 11), '- ')).text).toBe('one\ntwo');
  });

  it('numbers the lines of a numbered list', () => {
    expect(result(toggleLinePrefix(at('one\ntwo\nthree', 0, 13), '1. ')).text).toBe('1. one\n2. two\n3. three');
    expect(result(toggleLinePrefix(at('1. one\n2. two', 0, 13), '1. ')).text).toBe('one\ntwo');
  });

  it('swaps one kind of marker for another and keeps the indent', () => {
    expect(result(toggleLinePrefix(at('- one', 3), '> ')).text).toBe('> one');
    expect(result(toggleLinePrefix(at('  1. nested', 5), '- ')).text).toBe('  - nested');
    expect(result(toggleLinePrefix(at('  - [ ] nested', 5), '- ')).text).toBe('  nested');
  });
});

describe('cycleHeading', () => {
  it('goes from text to a heading, to a smaller one, and back', () => {
    const second = result(cycleHeading(at('Title', 2))).text;
    expect(second).toBe('## Title');
    const third = result(cycleHeading(at(second, 4))).text;
    expect(third).toBe('### Title');
    expect(result(cycleHeading(at(third, 5))).text).toBe('Title');
  });
});

describe('insertBlock', () => {
  it('puts a block on lines of its own', () => {
    expect(result(insertBlock(at('one\ntwo', 3), '---')).text).toBe('one\n\n---\n\ntwo');
    expect(result(insertBlock(at('', 0), '---')).text).toBe('---\n');
    expect(result(insertBlock(at('one\n\n', 5), '---')).text).toBe('one\n\n---\n');
  });

  it('puts it where it was dropped, whatever is selected', () => {
    expect(result(insertBlock(at('one\n\ntwo', 0, 3), '![a](b)', { at: 8 })).text).toBe('one\n\ntwo\n\n![a](b)\n');
  });

  it('leaves the cursor after it, or selects the part asked for', () => {
    expect(result(insertBlock(at('', 0), '---')).cursor).toBe(3);
    expect(result(insertBlock(at('', 0), '[text](url)', { select: { at: 1, length: 4 } })).selected).toBe('text');
  });
});

describe('codeBlock', () => {
  it('opens an empty block with the cursor inside', () => {
    expect(result(codeBlock(at('', 0)))).toMatchObject({ text: '```\n\n```\n', cursor: 4 });
  });

  it('fences the selected lines', () => {
    expect(result(codeBlock(at('before\nlet a = 1;\nafter', 9, 14))).text).toBe('before\n```\nlet a = 1;\n```\nafter');
  });
});

describe('link', () => {
  it('writes a link with its text selected to type over', () => {
    expect(result(link(at('', 0), 'text'))).toMatchObject({ text: '[text](url)', selected: 'text' });
  });

  it('makes the selection the text, with the address selected', () => {
    expect(result(link(at('see the docs', 8, 12), 'text'))).toMatchObject({ text: 'see the [docs](url)', selected: 'url' });
  });

  it('makes a selected address the address', () => {
    expect(result(link(at('https://example.com/a', 0, 21), 'text'))).toMatchObject({ text: '[text](https://example.com/a)', selected: 'text' });
  });
});

describe('table', () => {
  it('is two columns to fill in', () => {
    expect(table('Column', 'Cell')).toBe('| Column | Column |\n| --- | --- |\n| Cell | Cell |');
  });
});

describe('fileMarkdown', () => {
  it('shows a picture, plays a film and links to anything else', () => {
    expect(fileMarkdown({ name: 'board top.jpg', mime: 'image/jpeg' }, '/api/projects/files/3')).toBe('![board top](/api/projects/files/3)');
    expect(fileMarkdown({ name: 'first boot.mp4', mime: 'video/mp4' }, '/api/projects/files/4')).toBe('<video src="/api/projects/files/4" controls></video>');
    expect(fileMarkdown({ name: 'bom.csv', mime: 'text/csv' }, '/api/projects/files/5')).toBe('[bom.csv](/api/projects/files/5)');
    expect(fileMarkdown({ name: 'notes', mime: null }, '/api/projects/files/6')).toBe('[notes](/api/projects/files/6)');
  });

  it('keeps square brackets out of the text, where they would end it', () => {
    expect(fileMarkdown({ name: 'rev [B].png', mime: 'image/png' }, '/f')).toBe('![rev B](/f)');
    expect(fileMarkdown({ name: '[draft].pdf', mime: 'application/pdf' }, '/f')).toBe('[draft.pdf](/f)');
  });
});
