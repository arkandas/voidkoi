import type { ReactNode } from 'react';

import { projectsPlace } from '@/modules/projects/lib/page-title';

export const generateMetadata = () => projectsPlace('archive');

export default function ArchiveLayout({ children }: { children: ReactNode }) {
  return children;
}
