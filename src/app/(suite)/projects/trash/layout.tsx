import type { ReactNode } from 'react';

import { projectsPlace } from '@/modules/projects/lib/page-title';

export const generateMetadata = () => projectsPlace('trash');

export default function TrashLayout({ children }: { children: ReactNode }) {
  return children;
}
