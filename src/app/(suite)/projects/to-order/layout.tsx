import type { ReactNode } from 'react';

import { projectsPlace } from '@/modules/projects/lib/page-title';

export const generateMetadata = () => projectsPlace('order');

export default function ToOrderLayout({ children }: { children: ReactNode }) {
  return children;
}
