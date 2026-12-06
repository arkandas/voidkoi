import { EditorSelection, type ChangeSpec, type EditorState, type Transaction } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';

/**
 * What the article's toolbar and shortcuts do to the text. Each leaves the
 * cursor where the next word goes.
 */

/** `**bold**` around the selection, or around the word the cursor is in; again to take it off. */
export function toggleWrap(state: EditorState, before: string, after = before): Transaction {
  return state.update(
    state.changeByRange(range => {
      let { from, to } = range;
      if (from === to) {
        const word = state.wordAt(from);
        if (word) ({ from, to } = word);
      }
      const inside = state.sliceDoc(from, to);
      const outerFrom = from - before.length;
      const outerTo = to + after.length;
      const wrapped = outerFrom >= 0 && state.sliceDoc(outerFrom, from) === before && state.sliceDoc(to, outerTo) === after;
      if (wrapped) {
        return {
          changes: [
            { from: outerFrom, to: from, insert: '' },
            { from: to, to: outerTo, insert: '' },
          ],
          range: EditorSelection.range(outerFrom, outerFrom + inside.length),
        };
      }
      return {
        changes: { from, to, insert: `${before}${inside}${after}` },
        range: EditorSelection.range(from + before.length, from + before.length + inside.length),
      };
    }),
    { scrollIntoView: true, userEvent: 'input' },
  );
}

/** The lines the selections touch, each once. */
function selectedLines(state: EditorState) {
  const seen = new Set<number>();
  const lines = [];
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number;
    const last = state.doc.lineAt(range.to).number;
    for (let number = first; number <= last; number++) {
      if (seen.has(number)) continue;
      seen.add(number);
      lines.push(state.doc.line(number));
    }
  }
  return lines;
}

const LIST_MARKER = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] |> )/;

/**
 * Start every selected line with `marker` ("- ", "1. ", "> "), or take it off
 * when they all have it. A line keeps its indent; another kind of marker is
 * swapped for this one.
 */
export function toggleLinePrefix(state: EditorState, marker: string): Transaction {
  const lines = selectedLines(state).filter(line => line.text.trim() !== '' || state.selection.ranges.length === 1);
  const numbered = marker === '1. ';
  const has = (text: string) => (numbered ? /^\s*\d+[.)] /.test(text) : text.trimStart().startsWith(marker));
  const all = lines.length > 0 && lines.every(line => has(line.text));
  const changes: ChangeSpec[] = [];
  lines.forEach((line, index) => {
    const indent = /^\s*/.exec(line.text)![0];
    const existing = LIST_MARKER.exec(line.text);
    const from = line.from + indent.length;
    const to = existing ? line.from + existing[0].length : from;
    changes.push({ from, to, insert: all ? '' : numbered ? `${index + 1}. ` : marker });
  });
  return state.update({ changes, scrollIntoView: true, userEvent: 'input' });
}

/** Cycle the line through ## , ### and plain text. */
export function cycleHeading(state: EditorState): Transaction {
  const changes: ChangeSpec[] = [];
  for (const line of selectedLines(state)) {
    const match = /^(#{1,6}) /.exec(line.text);
    const level = match ? match[1]!.length : 0;
    const next = level === 0 ? 2 : level === 2 ? 3 : 0;
    changes.push({ from: line.from, to: line.from + (match ? match[0].length : 0), insert: next ? `${'#'.repeat(next)} ` : '' });
  }
  return state.update({ changes, scrollIntoView: true, userEvent: 'input' });
}

/**
 * Put a block on lines of its own, at `at` or over the selection: blank lines
 * around it unless they're already there. `select` is the part of the block to
 * leave selected, as an offset and length within it.
 */
export function insertBlock(state: EditorState, block: string, options: { at?: number | null; select?: { at: number; length: number } } = {}): Transaction {
  const from = options.at ?? state.selection.main.from;
  const to = options.at ?? state.selection.main.to;
  const before = state.sliceDoc(Math.max(0, from - 2), from);
  const after = state.sliceDoc(to, to + 2);
  const lead = from === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const tail = after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : to === state.doc.length ? '\n' : '\n\n';
  const start = from + lead.length;
  const selection = options.select
    ? EditorSelection.single(start + options.select.at, start + options.select.at + options.select.length)
    : EditorSelection.cursor(start + block.length);
  return state.update({ changes: { from, to, insert: `${lead}${block}${tail}` }, selection, scrollIntoView: true, userEvent: 'input' });
}

/** A fenced code block around the selected lines, or an empty one. */
export function codeBlock(state: EditorState): Transaction {
  const range = state.selection.main;
  if (range.empty) return insertBlock(state, '```\n\n```', { select: { at: 4, length: 0 } });
  const first = state.doc.lineAt(range.from);
  const last = state.doc.lineAt(range.to);
  const text = state.sliceDoc(first.from, last.to);
  return state.update({
    changes: { from: first.from, to: last.to, insert: `\`\`\`\n${text}\n\`\`\`` },
    selection: EditorSelection.cursor(first.from + 3),
    scrollIntoView: true,
    userEvent: 'input',
  });
}

/** `[selection](url)` with "url" selected to type over; or `[text](url)` with "text" selected. */
export function link(state: EditorState, placeholder: string): Transaction {
  const range = state.selection.main;
  const text = state.sliceDoc(range.from, range.to);
  if (/^https?:\/\/\S+$/.test(text)) {
    return state.update({
      changes: { from: range.from, to: range.to, insert: `[${placeholder}](${text})` },
      selection: EditorSelection.single(range.from + 1, range.from + 1 + placeholder.length),
      scrollIntoView: true,
      userEvent: 'input',
    });
  }
  const label = text || placeholder;
  const urlAt = range.from + label.length + 3;
  return state.update({
    changes: { from: range.from, to: range.to, insert: `[${label}](url)` },
    selection: text ? EditorSelection.single(urlAt, urlAt + 3) : EditorSelection.single(range.from + 1, range.from + 1 + label.length),
    scrollIntoView: true,
    userEvent: 'input',
  });
}

/** A table to fill in, with its words in the reader's language. */
export function table(column: string, cell: string): string {
  return `| ${column} | ${column} |\n| --- | --- |\n| ${cell} | ${cell} |`;
}

export function run(view: EditorView | null, make: (state: EditorState) => Transaction): boolean {
  if (!view) return false;
  view.dispatch(make(view.state));
  view.focus();
  return true;
}

/** The Markdown that puts a file of the project in an article: a picture, a film, or a link to anything else. */
export function fileMarkdown(file: { name: string; mime: string | null }, url: string): string {
  const label = file.name.replace(/\.[^.]+$/, '').replace(/[[\]]/g, '').trim() || file.name.replace(/[[\]]/g, '');
  const type = file.mime ?? '';
  if (type.startsWith('image/')) return `![${label}](${url})`;
  if (type.startsWith('video/')) return `<video src="${url}" controls></video>`;
  return `[${file.name.replace(/[[\]]/g, '')}](${url})`;
}
