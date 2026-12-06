import type { ReactNode } from 'react';

import { projectsPlace } from '@/modules/projects/lib/page-title';

export const generateMetadata = () => projectsPlace('activity');

export default function ActivityLayout({ children }: { children: ReactNode }) {
  return children;
}
