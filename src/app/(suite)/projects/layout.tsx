import '@/styles/markdown.css';
import '@/modules/projects/projects.css';

import type { ReactNode } from 'react';

import { requireAppPage } from '@/lib/app-access';
import { appMetadata } from '@/lib/page-title';
import { ProjectsShell } from '@/modules/projects/components/layout/projects-shell';

export const generateMetadata = () => appMetadata('projects');

export default async function ProjectsLayout({ children }: { children: ReactNode }) {
  await requireAppPage('projects');
  return <ProjectsShell>{children}</ProjectsShell>;
}
