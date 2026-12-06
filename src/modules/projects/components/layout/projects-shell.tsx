'use client';

import type { ReactNode } from 'react';

import { AppPanel } from '@/components/layout/app-nav';
import { ProjectsProvider } from '@/modules/projects/components/projects-context';

import { Sidebar } from './sidebar';
import { TabBar } from './tab-bar';

/** Projects inside the suite: its places and pinned projects beside the open page. */
export function ProjectsShell({ children }: { children: ReactNode }) {
  return (
    <ProjectsProvider>
      <div data-app="projects" className="flex min-w-0 flex-1">
        <Sidebar />
        <AppPanel below={<TabBar />}>{children}</AppPanel>
      </div>
    </ProjectsProvider>
  );
}
