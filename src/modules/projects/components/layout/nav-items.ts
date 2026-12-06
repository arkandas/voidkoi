'use client';

import { Activity, Archive, FolderKanban, ShoppingCart, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { AppNavItem } from '@/components/layout/app-nav';
import { useProjects } from '@/modules/projects/components/projects-context';
import { PLACE_HREFS, projectOfPath } from '@/modules/projects/lib/routes';

/** The places in Projects, in order. The sidebar and the tab bar both draw this list. */
export function useNavItems(): AppNavItem[] {
  const t = useTranslations('projects.nav');
  const { nav } = useProjects();
  return [
    { href: PLACE_HREFS.projects, label: t('projects'), Icon: FolderKanban },
    { href: PLACE_HREFS.activity, label: t('activity'), Icon: Activity },
    { href: PLACE_HREFS.order, label: t('order'), Icon: ShoppingCart, count: nav?.toOrder ?? 0 },
    { href: PLACE_HREFS.archive, label: t('archive'), Icon: Archive },
    { href: PLACE_HREFS.trash, label: t('trash'), Icon: Trash },
  ];
}

/** Projects is the tracker and every project opened from it. */
export function isCurrent(pathname: string, href: string): boolean {
  if (href === PLACE_HREFS.projects) return pathname === href || projectOfPath(pathname) !== null;
  return pathname === href || pathname.startsWith(`${href}/`);
}
