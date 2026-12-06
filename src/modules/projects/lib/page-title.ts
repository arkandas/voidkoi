import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { appMetadata } from '@/lib/page-title';
import type { PlaceId } from '@/modules/projects/lib/routes';

/** A place in Projects, set from its layout: "Activity · Projects". */
export async function projectsPlace(place: Exclude<PlaceId, 'projects'>): Promise<Metadata> {
  const t = await getTranslations('projects.nav');
  return appMetadata('projects', t(place));
}
