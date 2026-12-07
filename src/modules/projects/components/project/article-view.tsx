'use client';

import { memo, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { gruvboxDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema, type Options } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

/**
 * HTML written in an article is drawn, within limits: GitHub's list of safe
 * tags plus films, sound and figures, which a write-up of something built
 * tends to have. No scripts, styles, forms, frames or anything that reaches
 * outside the article.
 */
const HTML_SCHEMA: Options = {
  ...defaultSchema,
  clobber: [],
  strip: ['script', 'style'],
  tagNames: [...(defaultSchema.tagNames ?? []), 'audio', 'figcaption', 'figure', 'mark', 'small', 'u', 'video'],
  attributes: {
    ...defaultSchema.attributes,
    audio: ['src', 'controls', 'loop', 'muted', 'preload'],
    source: [...(defaultSchema.attributes?.source ?? []), 'src', 'type'],
    video: ['src', 'controls', 'loop', 'muted', 'playsInline', 'poster', 'preload', 'width', 'height'],
  },
};

const REMARK = [remarkGfm];
const REHYPE = [rehypeRaw, [rehypeSanitize, HTML_SCHEMA]] as never;

type Position = { start: { line: number }; end: { line: number } };

/** Code in an article: a highlighted block, or a word in the text. */
function Code({ className, children, node }: { className?: string; children?: ReactNode; node?: unknown }) {
  const language = /language-(\w+)/.exec(className || '')?.[1];
  const position = (node as { position?: Position } | undefined)?.position;
  const block = position?.start.line !== position?.end.line;
  if (!language && !block) return <code>{children}</code>;
  return (
    <div className="highlighted-block">
      <SyntaxHighlighter
        style={gruvboxDark}
        language={language ?? 'text'}
        PreTag="div"
        customStyle={{ borderRadius: '10px', fontSize: '0.85em', margin: 0, padding: '1.1em 1.25em' }}
      >
        {String(children).replace(/\n$/, '')}
      </SyntaxHighlighter>
    </div>
  );
}

/** One of a project's files, named by its own address. */
const OWN_FILE = /^(?:https?:\/\/[^/]+)?\/api\/projects\/files\/\d+$/;

/**
 * A picture in an article. A photo no browser shows as it is, like one from
 * an iPhone, may be named by its own address: it is asked for again as the
 * copy the server keeps of it.
 */
function Picture({ src, alt, title }: { src?: string; alt?: string; title?: string }) {
  const [copy, setCopy] = useState(false);
  return (
    <img
      src={src && copy ? `${src}/preview` : src}
      alt={alt ?? ''}
      title={title}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (src && !copy && OWN_FILE.test(src)) setCopy(true);
      }}
    />
  );
}

const COMPONENTS: Components = {
  code: Code,
  // The highlighter draws its own box: the pre around it would be a second one.
  pre: ({ children }) => <>{children}</>,
  // A link never leaves the editor: it opens beside it.
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  img: ({ src, alt, title }) => <Picture src={typeof src === 'string' ? src : undefined} alt={alt} title={title} />,
  input: ({ checked }) => <input type="checkbox" checked={Boolean(checked)} disabled readOnly />,
};

/** The article as it will read: GitHub's Markdown, HTML within limits and highlighted code. */
export const ArticleView = memo(function ArticleView({ title, content }: { title: string; content: string }) {
  return (
    <div className="markdown-body">
      {title ? <h1>{title}</h1> : null}
      <ReactMarkdown remarkPlugins={REMARK} rehypePlugins={REHYPE} components={COMPONENTS}>
        {content}
      </ReactMarkdown>
    </div>
  );
});
