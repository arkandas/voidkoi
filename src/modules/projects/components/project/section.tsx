import type { ReactNode } from 'react';

import { Card } from '@/components/ui';
import { cn } from '@/lib/cn';

const WIDTHS = { narrow: 'max-w-3xl', wide: 'max-w-6xl', full: '' };

/**
 * A part of a project's page under its tabs: a column that scrolls by itself.
 * Pages of text keep a narrow column, cards a wide one, and tables and grids
 * take the whole panel.
 */
export function SectionBody({ children, width = 'wide' }: { children: ReactNode; width?: keyof typeof WIDTHS }) {
  return (
    <div className="themed-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="p-3 pb-28 sm:p-4 sm:pb-28 lg:p-5 lg:pb-28">
        <div className={cn('mx-auto w-full', WIDTHS[width])}>{children}</div>
      </div>
    </div>
  );
}

/** A card with its title, an icon in the app's colour beside it and, at the end of that line, what leads further. */
export function TitledCard({
  icon,
  title,
  action,
  className,
  children,
}: {
  icon?: ReactNode;
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn('min-w-0 sm:p-5', className)}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-ink">
          {icon ? <span className="shrink-0 text-accent">{icon}</span> : null}
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** The quiet link at the end of a card's title line. */
export const cardLink =
  '-mr-2 inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-ink-muted transition-colors hover:bg-muted hover:text-ink focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25';
