/** Where everything in Projects lives. */

/** The app's places, as its sidebar and its phone tab bar list them. */
export const PLACE_HREFS = {
  projects: '/projects',
  activity: '/projects/activity',
  order: '/projects/to-order',
  archive: '/projects/archive',
  trash: '/projects/trash',
} as const;

export type PlaceId = keyof typeof PLACE_HREFS;

/** The parts of a project's page, in the order of its tabs. Parts shows for hardware only. */
export const SECTIONS = ['overview', 'log', 'milestones', 'parts', 'files', 'releases', 'article'] as const;
export type Section = (typeof SECTIONS)[number];

export function projectHref(id: number, section: Section = 'overview'): string {
  return section === 'overview' ? `/projects/${id}` : `/projects/${id}/${section}`;
}

/** The project a path is in, if it is in one. */
export function projectOfPath(pathname: string): number | null {
  const match = /^\/projects\/(\d+)(?:\/|$)/.exec(pathname);
  return match ? Number(match[1]) : null;
}

/** The section of a project's page a path shows. */
export function sectionOfPath(pathname: string): Section {
  const section = /^\/projects\/\d+\/([a-z]+)/.exec(pathname)?.[1];
  return (SECTIONS as readonly string[]).includes(section ?? '') ? (section as Section) : 'overview';
}
