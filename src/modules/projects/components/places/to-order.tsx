'use client';

import { Check, CheckCheck, ExternalLink, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { PageHeader, PageLayout } from '@/components/layout/page-layout';
import { Button, Card, EmptyState, Spinner, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useApiError } from '@/lib/use-api-error';
import { Thumb, useFormat } from '@/modules/projects/components/bits';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api } from '@/modules/projects/lib/api';
import type { OrderItem } from '@/modules/projects/lib/api-types';
import { lineTotal, totalCost } from '@/modules/projects/lib/money';
import { projectHref } from '@/modules/projects/lib/routes';

/** The parts still to buy, from every project in hand, gathered by where they are bought. */
export function ToOrder() {
  const t = useTranslations('projects');
  const toast = useToast();
  const apiError = useApiError();
  const format = useFormat();
  const { refresh } = useProjects();
  const [items, setItems] = useState<OrderItem[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Ticked here, and kept in view until the page is left, so a slip is one click to undo.
  const [ordered, setOrdered] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    let current = true;
    api.toOrder().then(
      loaded => {
        if (!current) return;
        setItems(loaded);
        setFailed(null);
      },
      error => {
        if (current) setFailed(apiError(error, 'loadFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, apiError]);

  const toggle = useCallback(
    async ({ project, part }: OrderItem): Promise<void> => {
      const done = !ordered.has(part.id);
      const mark = (on: boolean) =>
        setOrdered(current => {
          const next = new Set(current);
          if (on) next.add(part.id);
          else next.delete(part.id);
          return next;
        });
      mark(done);
      try {
        await api.updatePart(project.id, part.id, { status: done ? 'ORDERED' : 'TO_ORDER' });
        refresh();
      } catch (error) {
        mark(!done);
        toast.show(apiError(error, 'saveFailed'), 'error');
      }
    },
    [ordered, refresh, toast, apiError],
  );

  /** Everything one supplier still owes goes into one order: each project's parts are marked together. */
  const markAll = async (rows: OrderItem[]): Promise<void> => {
    const byProject = new Map<number, number[]>();
    for (const { project, part } of rows) byProject.set(project.id, [...(byProject.get(project.id) ?? []), part.id]);
    try {
      for (const [projectId, ids] of byProject) await api.updateParts(projectId, ids, { status: 'ORDERED' });
      setOrdered(current => new Set([...current, ...rows.map(row => row.part.id)]));
    } catch (error) {
      toast.show(apiError(error, 'saveFailed'), 'error');
    }
    refresh();
  };

  const open = (items ?? []).filter(item => !ordered.has(item.part.id));
  const suppliers = [...new Set((items ?? []).map(item => item.part.supplier))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));

  return (
    <PageLayout
      header={
        <PageHeader
          icon={<ShoppingCart size={18} />}
          title={t('nav.order')}
          action={
            items && items.length > 0 ? (
              <p className="text-[13px] text-ink-muted tabular-nums">
                {t.rich('order.total', {
                  count: open.length,
                  cost: format.money(totalCost(open.map(item => item.part))),
                  b: chunks => <b className="font-semibold text-ink">{chunks}</b>,
                })}
              </p>
            ) : null
          }
        />
      }
    >
      {failed && !items ? (
        <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} />
      ) : !items ? (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState className="py-20" icon={<ShoppingCart size={24} />} title={t('order.empty')} />
      ) : (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {suppliers.map(supplier => {
            const rows = items.filter(item => item.part.supplier === supplier);
            const left = rows.filter(item => !ordered.has(item.part.id));
            return (
              <Card key={supplier} className="overflow-hidden p-0 sm:p-0">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                  <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-ink">
                    <span className="truncate">{supplier || t('order.noSupplier')}</span>
                    <span className="min-w-5 shrink-0 rounded-full bg-muted px-1.5 text-center text-[11px] leading-5 font-semibold text-ink-muted tabular-nums">
                      {left.length}
                    </span>
                  </h2>
                  <span className="flex shrink-0 items-center gap-3">
                    {left.length > 1 ? (
                      <Button variant="outline" size="sm" icon={<CheckCheck size={15} />} onClick={() => void markAll(left)}>
                        {t('order.markAll')}
                      </Button>
                    ) : null}
                    <span className="font-mono text-sm tracking-[-0.01em] text-ink tabular-nums">{format.money(totalCost(left.map(item => item.part)))}</span>
                  </span>
                </div>
                <ul className="divide-y divide-line">
                  {rows.map(item => {
                    const { part, project } = item;
                    const done = ordered.has(part.id);
                    return (
                      <li key={part.id} className="grid min-h-[3.25rem] grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-sm sm:grid-cols-[1.5rem_minmax(0,1fr)_11rem_auto]">
                        <button
                          type="button"
                          onClick={() => void toggle(item)}
                          aria-pressed={done}
                          aria-label={done ? t('order.undo', { name: part.name }) : t('order.mark', { name: part.name })}
                          title={done ? t('order.undo', { name: part.name }) : t('order.mark', { name: part.name })}
                          className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-200 sm:size-6',
                            'focus:outline-hidden focus-visible:ring-4 focus-visible:ring-accent/25',
                            done ? 'border-accent bg-accent text-accent-ink' : 'check-edge hover:border-accent hover:bg-accent-soft',
                          )}
                        >
                          {done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}
                        </button>
                        <span className="min-w-0">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className={cn('truncate', done ? 'font-medium text-ink-muted line-through' : 'font-semibold text-ink')}>{part.name}</span>
                            {part.url ? (
                              <a
                                href={part.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t('parts.openLink', { name: part.name })}
                                title={t('parts.openLink', { name: part.name })}
                                className="shrink-0 rounded-sm text-ink-faint transition-colors hover:text-accent focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50"
                              >
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            ) : null}
                          </span>
                          <span className="block truncate text-xs text-ink-muted tabular-nums">
                            {part.partNumber ? `${part.partNumber} · ` : ''}
                            {part.quantity} × {format.unitPrice(part.unitPrice)}
                          </span>
                        </span>
                        <Link
                          href={projectHref(project.id, 'parts')}
                          className="hidden min-w-0 items-center gap-1.5 rounded-md py-0.5 pr-1.5 pl-0.5 text-[13px] font-semibold text-ink transition-colors hover:bg-muted focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50 sm:flex"
                        >
                          <Thumb project={project} size="xs" />
                          <span className="truncate">{project.name}</span>
                        </Link>
                        <span className="text-right font-mono text-sm tracking-[-0.01em] text-ink tabular-nums">{format.lineTotal(lineTotal(part))}</span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
