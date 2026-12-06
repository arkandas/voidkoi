'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { AppIcon } from '@/components/brand/mark';
import { AppAside, AppBrand, countLabel } from '@/components/layout/app-nav';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { Thumb } from '@/modules/projects/components/bits';
import { useProjects } from '@/modules/projects/components/projects-context';
import { PLACE_HREFS, projectHref, projectOfPath } from '@/modules/projects/lib/routes';

import { isCurrent, useNavItems } from './nav-items';

const row = 'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25';
const here = 'bg-card font-semibold text-ink shadow-xs ring-1 ring-line';
const elsewhere = 'font-medium text-ink-muted hover:bg-card/60 hover:text-ink';

/** Where you can go in Projects, the projects kept at hand, and the trash at the foot. Wide screens only. */
export function Sidebar() {
  const t = useTranslations('projects');
  const pathname = usePathname();
  const { nav } = useProjects();
  const items = useNavItems();
  const places = items.filter(item => item.href !== PLACE_HREFS.trash);
  const trash = items.find(item => item.href === PLACE_HREFS.trash)!;
  const open = projectOfPath(pathname);
  const pinned = nav?.pinned ?? [];
  // An open project marks its own row when it is pinned, and Projects otherwise.
  const openIsPinned = open !== null && pinned.some(project => project.id === open);
  const TrashIcon = trash.Icon!;
  const trashCurrent = isCurrent(pathname, trash.href);

  return (
    <AppAside>
      <AppBrand href={PLACE_HREFS.projects} mark={<AppIcon app="projects" size={28} className="rounded-lg" />} name={t('app.name')} />

      <div className="themed-scroll -mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-1">
        <nav aria-label={t('nav.label')}>
          <ul className="flex flex-col gap-0.5">
            {places.map(({ href, label, Icon, count = 0 }) => {
              const current = isCurrent(pathname, href) && !(href === PLACE_HREFS.projects && openIsPinned);
              return (
                <li key={href}>
                  <Link href={href} aria-current={current ? 'page' : undefined} className={cn(row, current ? here : elsewhere)}>
                    {Icon ? <Icon size={17} aria-hidden="true" className={cn('shrink-0', current && 'text-accent')} /> : null}
                    <span className="flex-1">{label}</span>
                    {count > 0 ? <Badge count>{countLabel(count)}</Badge> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {pinned.length > 0 ? (
          <nav aria-label={t('nav.pinned')}>
            <p className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">{t('nav.pinned')}</p>
            <ul className="flex flex-col gap-0.5">
              {pinned.map(project => {
                const current = project.id === open;
                return (
                  <li key={project.id}>
                    <Link href={projectHref(project.id)} aria-current={current ? 'page' : undefined} className={cn(row, current ? here : elsewhere)}>
                      <Thumb project={project} size="xs" />
                      <span className="min-w-0 flex-1 truncate">{project.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </div>

      <Link
        href={trash.href}
        aria-current={trashCurrent ? 'page' : undefined}
        className={cn(
          'flex h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors',
          'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
          trashCurrent ? here : elsewhere,
        )}
      >
        <TrashIcon size={18} aria-hidden="true" className={cn('shrink-0', trashCurrent && 'text-accent')} />
        {trash.label}
      </Link>
    </AppAside>
  );
}
