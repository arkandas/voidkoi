'use client';

import { useLocale } from 'next-intl';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api } from '@/modules/projects/lib/api';
import type { ProjectsNav } from '@/modules/projects/lib/api-types';
import { defaultCurrency } from '@/modules/projects/lib/money';

interface ProjectsContextValue {
  /** What the sidebar shows, null until it loads. */
  nav: ProjectsNav | null;
  /** The currency parts are priced in. */
  currency: string;
  /** The biggest file a project takes, in bytes. Null: any size, or not known yet. */
  maxUploadBytes: number | null;
  /** Reads the sidebar's counts and pinned projects again, after something that changes them. */
  refresh(): void;
}

const ProjectsContext = createContext<ProjectsContextValue | null>(null);

export function useProjects(): ProjectsContextValue {
  const context = useContext(ProjectsContext);
  if (!context) throw new Error('useProjects must be used inside the Projects shell');
  return context;
}

/** What every page of Projects shares: the pinned projects, the parts still to buy and the account's currency. */
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [nav, setNav] = useState<ProjectsNav | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.nav().then(
      loaded => {
        if (current) setNav(loaded);
      },
      () => {
        // The sidebar goes without its counts; the page itself says what failed.
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const refresh = useCallback(() => setAttempt(count => count + 1), []);
  const value = useMemo(() => ({ nav, currency: nav?.currency ?? defaultCurrency(locale), maxUploadBytes: nav?.maxUploadBytes ?? null, refresh }), [nav, locale, refresh]);
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}
