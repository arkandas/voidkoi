/** The article as it leaves the app: its Markdown with the pictures beside it. Kept free of React so it can be tested directly. */

/**
 * Where the app serves a project's file from, as an article's Markdown names
 * it: the path the editor writes, or the whole address someone pasted.
 */
const FILE_URL = /(?:https?:\/\/[^\s/"'()<>]+)?\/api\/projects\/files\/(\d+)(?:\/(?:thumb|preview))?(?:\?[\w=&.-]*)?/g;

/** The files an article shows or links to, each once, in the order they come up. */
export function articleFileIds(content: string): number[] {
  return [...new Set([...content.matchAll(FILE_URL)].map(match => Number(match[1])))];
}

/** A file name that is safe in a link and on any disk: plain letters, digits, dots and hyphens. */
export function mediaName(name: string): string {
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'file'}${extension ? `.${extension}` : ''}`;
}

export interface ExportedArticle {
  /** The Markdown, its title first, with every file of the project named as `media/<name>`. */
  markdown: string;
  /** The files it names, with where each goes in the download. */
  media: Array<{ id: number; path: string }>;
}

/**
 * An article ready for somewhere else. Addresses inside the app would not open
 * there, so each file it uses goes into `media/` under a plain name, and the
 * Markdown points at that. Two files with one name get a number.
 */
export function exportArticle(title: string, content: string, files: ReadonlyArray<{ id: number; name: string }>): ExportedArticle {
  const taken = new Set<string>();
  const paths = new Map<number, string>();
  for (const id of articleFileIds(content)) {
    const file = files.find(other => other.id === id);
    if (!file) continue;
    const name = mediaName(file.name);
    const dot = name.lastIndexOf('.');
    let free = name;
    for (let count = 2; taken.has(free); count++) free = dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
    taken.add(free);
    paths.set(id, `media/${free}`);
  }
  const body = content.replace(FILE_URL, (whole, id: string) => paths.get(Number(id)) ?? whole).trim();
  const heading = title.trim() && !/^#\s/.test(body) ? `# ${title.trim()}\n\n` : '';
  return { markdown: `${heading}${body}\n`, media: [...paths].map(([id, path]) => ({ id, path })) };
}

/** How long an article is, as a writer counts it. */
export function wordCount(content: string): number {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split(/\s+/)
    .filter(word => /[\p{L}\p{N}]/u.test(word)).length;
}
