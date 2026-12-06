'use client';

import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { drawSelection, dropCursor, EditorView, highlightSpecialChars, keymap, placeholder as placeholderText } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef } from 'react';

import { filesOfDrop } from '@/lib/picked-files';
import { cycleHeading, link, run, toggleWrap } from '@/modules/projects/lib/editor-commands';

/** Markdown weighted and coloured from the theme's tokens, so it follows light and dark by itself. */
const markdownStyle = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '700', fontSize: '1.22em', color: 'var(--ink)' },
  { tag: tags.heading2, fontWeight: '700', fontSize: '1.12em', color: 'var(--ink)' },
  { tag: [tags.heading3, tags.heading4, tags.heading5, tags.heading6], fontWeight: '700', color: 'var(--ink)' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: 'var(--accent)' },
  { tag: tags.monospace, color: 'var(--ink-muted)' },
  { tag: tags.quote, color: 'var(--ink-muted)', fontStyle: 'italic' },
  { tag: [tags.processingInstruction, tags.contentSeparator, tags.labelName, tags.comment], color: 'var(--ink-faint)' },
  { tag: tags.list, color: 'var(--accent)' },
]);

const theme = EditorView.theme({
  '&': { color: 'var(--ink)', backgroundColor: 'transparent', fontSize: '14.5px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.75', overflow: 'visible' },
  '.cm-content': { padding: '4px 0 40vh', caretColor: 'var(--accent)' },
  '.cm-line': { padding: '0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 22%, transparent) !important',
  },
  '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)' },
  '.cm-placeholder': { color: 'var(--ink-faint)' },
  '.cm-panels': { backgroundColor: 'var(--raised)', color: 'var(--ink)', borderColor: 'var(--line)' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--line)' },
  '.cm-search': { fontFamily: 'inherit', fontSize: '13px', padding: '6px 8px' },
  '.cm-textfield': { border: '1px solid var(--line-strong)', borderRadius: '6px', backgroundColor: 'var(--surface)', color: 'var(--ink)', padding: '2px 6px' },
  '.cm-button': { backgroundImage: 'none', backgroundColor: 'var(--muted)', border: '1px solid var(--line-strong)', borderRadius: '6px', color: 'var(--ink)' },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--warning) 30%, transparent)' },
  '.cm-searchMatch-selected': { backgroundColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' },
});

export interface ArticleEditorProps {
  initial: string;
  onChange(text: string): void;
  /** Files pasted or dropped, with where a drop landed. */
  onFiles(files: File[], at: number | null): void;
  onSave(): void;
  onReady(view: EditorView | null): void;
  placeholder: string;
  linkPlaceholder: string;
  label: string;
}

/**
 * The article's Markdown editor: headings and emphasis shown as they are
 * typed, the usual shortcuts, search, and files pasted or dropped in. It grows
 * with the text; the column around it scrolls.
 */
export function ArticleEditor({ initial, onChange, onFiles, onSave, onReady, placeholder, linkPlaceholder, label }: ArticleEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  // Read through refs: the editor is made once and outlives every render.
  const handlers = useRef({ onChange, onFiles, onSave, linkPlaceholder });
  useEffect(() => {
    handlers.current = { onChange, onFiles, onSave, linkPlaceholder };
  }, [onChange, onFiles, onSave, linkPlaceholder]);

  useEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial,
        extensions: [
          highlightSpecialChars(),
          history(),
          drawSelection(),
          dropCursor(),
          indentOnInput(),
          closeBrackets(),
          highlightSelectionMatches(),
          search({ top: true }),
          EditorView.lineWrapping,
          EditorState.tabSize.of(2),
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(markdownStyle),
          theme,
          placeholderText(placeholder),
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'true', autocapitalize: 'sentences' }),
          keymap.of([
            { key: 'Mod-b', run: target => run(target, state => toggleWrap(state, '**')) },
            { key: 'Mod-i', run: target => run(target, state => toggleWrap(state, '_')) },
            { key: 'Mod-k', run: target => run(target, state => link(state, handlers.current.linkPlaceholder)) },
            { key: 'Mod-Alt-2', run: target => run(target, cycleHeading) },
            {
              key: 'Mod-s',
              run: () => {
                handlers.current.onSave();
                return true;
              },
            },
            ...closeBracketsKeymap,
            ...searchKeymap,
            ...historyKeymap,
            indentWithTab,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of(update => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            paste(event) {
              const files = Array.from(event.clipboardData?.files ?? []);
              if (files.length === 0) return false;
              event.preventDefault();
              handlers.current.onFiles(files, null);
              return true;
            },
            drop(event, target) {
              if (!event.dataTransfer || event.dataTransfer.files.length === 0) return false;
              event.preventDefault();
              const at = target.posAtCoords({ x: event.clientX, y: event.clientY });
              // A dropped folder gives every file inside it.
              void filesOfDrop(event.dataTransfer).then(files => {
                if (files.length > 0) handlers.current.onFiles(files, at);
              });
              return true;
            },
          }),
        ],
      }),
    });
    onReady(view);
    return () => {
      onReady(null);
      view.destroy();
    };
    // The editor is made once, with the text it opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={host} className="min-h-[40vh]" />;
}
