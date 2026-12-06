import type { AppManifest } from '@/modules/types';

/** Projects: what the account builds, from the first idea to the last release. */
export const manifest: AppManifest = {
  id: 'projects',
  href: '/projects',
  subApps: [],
  settings: true,
  admin: true,
};
