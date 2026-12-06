'use client';

import { Columns3, Download, FileUp, Package, Pencil, Plus, Trash, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type ChangeEvent } from 'react';

import { ActionMenu, Button, Confirm, EmptyState, Segmented, useToast } from '@/components/ui';
import { ProgressBar, useFormat } from '@/modules/projects/components/bits';
import { api, type PartInput } from '@/modules/projects/lib/api';
import { PART_STATUSES, type PartDto } from '@/modules/projects/lib/api-types';
import { mediaName } from '@/modules/projects/lib/article';
import { partsFromRows, rowsFromParts, toCsv, type ImportedPart } from '@/modules/projects/lib/csv';
import { totalCost } from '@/modules/projects/lib/money';
import { nextSort, shownColumns, sortParts, type PartColumn, type PartSort } from '@/modules/projects/lib/part-columns';
import { LIMITS } from '@/modules/projects/lib/validate';

import { BulkDialog } from './bulk-dialog';
import { ColumnsDialog } from './columns-dialog';
import { PartDialog, type PartDialogState } from './part-dialog';
import { PartsTable } from './parts-table';
import { useProject } from './project-context';
import { SectionBody } from './section';

const FILTERS = ['all', ...PART_STATUSES] as const;
type Filter = (typeof FILTERS)[number];

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[10px] border border-line bg-card px-3 py-2.5 shadow-xs">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="truncate font-mono text-[17px] leading-[26px] tracking-[-0.01em] text-ink tabular-nums">{value}</div>
      {children}
    </div>
  );
}

/** Hands the browser a file made on the page. */
function saveFile(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Let go of it once the download has had time to start.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * The parts a project needs: what each is, where it goes on the board, what it
 * costs, where it comes from and whether it is here yet. The list shows the
 * columns the project chose, sorts by any of them, and changes many parts at once.
 */
export function Parts() {
  const t = useTranslations('projects.parts');
  const locale = useLocale();
  const toast = useToast();
  const format = useFormat();
  const { project, change } = useProject();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<PartSort | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [dialog, setDialog] = useState<PartDialogState>(null);
  const [deleting, setDeleting] = useState<PartDto | null>(null);
  const [importing, setImporting] = useState<ImportedPart[] | null>(null);
  const [choosingColumns, setChoosingColumns] = useState(false);
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const total = totalCost(project.parts);
  const toOrder = project.parts.filter(part => part.status === 'TO_ORDER').length;
  const columns = shownColumns(project.partColumns, project.parts);
  const shown = sortParts(
    project.parts.filter(part => filter === 'all' || part.status === filter),
    sort,
    locale,
  );
  const suppliers = [...new Set(project.parts.map(part => part.supplier).filter(Boolean))].sort();
  // Only parts still in the list and in view count: a part deleted or filtered away is no longer chosen.
  const chosen = shown.filter(part => selected.has(part.id)).map(part => part.id);

  const savePart = (input: PartInput): Promise<boolean> =>
    dialog?.mode === 'edit' ? change(() => api.updatePart(project.id, dialog.part.id, input)) : change(() => api.addPart(project.id, input));

  const changeChosen = async (changes: Omit<PartInput, 'name'>): Promise<boolean> => {
    const saved = await change(() => api.updateParts(project.id, chosen, changes));
    if (saved) setSelected(new Set());
    return saved;
  };

  /** Reads a bill of materials. The parser is only fetched when someone imports one. */
  const onPick = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const Papa = (await import('papaparse')).default;
      const rows = await new Promise<string[][]>((resolve, reject) => {
        Papa.parse<string[]>(file, { skipEmptyLines: 'greedy', complete: result => resolve(result.data), error: reject });
      });
      const parts = partsFromRows(rows);
      if (parts.length === 0) toast.show(t('importNone'), 'error');
      else if (parts.length > LIMITS.imported) toast.show(t('importTooMany', { max: LIMITS.imported }), 'error');
      else setImporting(parts);
    } catch {
      toast.show(t('importFailed'), 'error');
    }
  };

  const exportList = (): void => saveFile(toCsv(rowsFromParts(shown, columns)), mediaName(`${project.name} bom.csv`));

  const importButton = (
    <>
      <input ref={fileInput} type="file" accept=".csv,text/csv" aria-label={t('import')} className="sr-only" onChange={event => void onPick(event)} />
      <Button variant="outline" size="sm" icon={<FileUp size={15} />} onClick={() => fileInput.current?.click()}>
        {t('import')}
      </Button>
    </>
  );
  const addButton = (
    <Button size="sm" icon={<Plus size={15} />} onClick={() => setDialog({ mode: 'create' })}>
      {t('add')}
    </Button>
  );

  const dialogs = (
    <>
      <PartDialog state={dialog} suppliers={suppliers} onClose={() => setDialog(null)} onSave={savePart} />
      <BulkDialog count={bulkEditing ? chosen.length : null} suppliers={suppliers} onClose={() => setBulkEditing(false)} onSave={changeChosen} />
      <ColumnsDialog
        open={choosingColumns}
        shown={columns}
        chosen={project.partColumns.length > 0}
        onClose={() => setChoosingColumns(false)}
        onSave={(next: PartColumn[]) => change(() => api.update(project.id, { partColumns: next }))}
      />
      <Confirm
        open={deleting !== null}
        title={t('deleteTitle')}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await change(() => api.deletePart(project.id, deleting.id), 'deleteFailed');
          setDeleting(null);
        }}
      >
        {t.rich('deleteBody', { name: deleting?.name ?? '', b: chunks => <strong className="text-ink">{chunks}</strong> })}
      </Confirm>
      <Confirm
        open={bulkDeleting}
        title={t('deleteManyTitle', { count: chosen.length })}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setBulkDeleting(false)}
        onConfirm={async () => {
          if (await change(() => api.deleteParts(project.id, chosen), 'deleteFailed')) setSelected(new Set());
          setBulkDeleting(false);
        }}
      >
        {t('deleteManyBody', { count: chosen.length })}
      </Confirm>
      <Confirm
        open={importing !== null}
        title={t('importTitle')}
        confirmLabel={t('importConfirm', { count: importing?.length ?? 0 })}
        onCancel={() => setImporting(null)}
        onConfirm={async () => {
          if (importing) await change(() => api.importParts(project.id, importing));
          setImporting(null);
        }}
      >
        {importing ? t('importBody', { count: importing.length, first: importing[0]?.name ?? '' }) : null}
      </Confirm>
    </>
  );

  if (project.parts.length === 0) {
    return (
      <SectionBody width="full">
        <EmptyState
          className="py-20"
          icon={<Package size={24} />}
          title={t('empty')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {importButton}
              {addButton}
            </div>
          }
        />
        {dialogs}
      </SectionBody>
    );
  }

  return (
    <SectionBody width="full">
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label={t('stats.parts')} value={String(project.parts.length)} />
        <Stat label={t('stats.cost')} value={format.money(total)} />
        <Stat label={t('stats.budget')} value={project.budget === null ? t('stats.noBudget') : format.money(project.budget)}>
          {project.budget ? <ProgressBar value={total / project.budget} className="mt-1.5" /> : null}
        </Stat>
        <Stat label={t('stats.toOrder')} value={String(toOrder)} />
      </div>

      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2">
        {chosen.length > 0 ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 rounded-xl bg-accent-soft py-1 pr-1 pl-3">
            <span className="mr-2 text-sm font-semibold text-ink tabular-nums">{t('selected', { count: chosen.length })}</span>
            <ActionMenu
              label={t('setStatus')}
              triggerClassName="h-8 gap-1.5 px-2.5 text-sm font-semibold text-ink"
              actions={PART_STATUSES.map(status => ({ label: t(`statuses.${status}`), icon: Package, onSelect: () => void changeChosen({ status }) }))}
            >
              <Package size={15} aria-hidden="true" />
              {t('setStatus')}
            </ActionMenu>
            <Button size="sm" variant="ghost" icon={<Pencil size={15} />} onClick={() => setBulkEditing(true)}>
              {t('edit')}
            </Button>
            <Button size="sm" variant="ghost" icon={<Trash size={15} />} onClick={() => setBulkDeleting(true)} className="text-danger hover:bg-danger-soft">
              {t('delete')}
            </Button>
            <Button size="sm" variant="ghost" icon={<X size={15} />} onClick={() => setSelected(new Set())} className="ml-auto">
              {t('clearSelection')}
            </Button>
          </div>
        ) : (
          <>
            <Segmented
              ariaLabel={t('status')}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map(value => ({ value, label: value === 'all' ? t('all') : t(`statuses.${value}`) }))}
            />
            <div className="flex-1" />
            <Button variant="outline" size="sm" icon={<Columns3 size={15} />} onClick={() => setChoosingColumns(true)} className="hidden sm:inline-flex">
              {t('columnsButton')}
            </Button>
            <Button variant="outline" size="sm" icon={<Download size={15} />} onClick={exportList}>
              {t('export')}
            </Button>
            {importButton}
            {addButton}
          </>
        )}
      </div>

      <PartsTable
        parts={shown}
        columns={columns}
        sort={sort}
        onSort={column => setSort(current => nextSort(current, column))}
        selected={selected}
        onSelect={setSelected}
        onChange={(part, changes) => change(() => api.updatePart(project.id, part.id, changes))}
        onEdit={part => setDialog({ mode: 'edit', part })}
        onDelete={setDeleting}
      />
      {shown.length === 0 ? <p className="px-3 py-10 text-center text-ink-muted">{t('emptyFilter')}</p> : null}
      <div className="mt-2 flex justify-end gap-3 border-t border-line px-3 pt-3 text-sm font-semibold text-ink tabular-nums">
        <span className="font-medium text-ink-muted">{t('count', { count: shown.length })}</span>
        {format.money(totalCost(shown))}
      </div>
      {dialogs}
    </SectionBody>
  );
}
