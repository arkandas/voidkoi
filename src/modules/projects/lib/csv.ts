import type { PartDto, PartStatus } from '@/modules/projects/lib/api-types';
import { amountText, lineTotal, parseAmount } from '@/modules/projects/lib/money';
import type { PartColumn } from '@/modules/projects/lib/part-columns';

/** Bills of materials in and out, as rows of cells. Kept free of React and of the parser so it can be tested directly. */

/** A part as a bill of materials lists it. Only the name is always there. */
export interface ImportedPart {
  name: string;
  reference: string;
  footprint: string;
  quantity: number;
  unitPrice: number;
  supplier: string;
  partNumber: string;
  manufacturer: string;
  mpn: string;
  url: string | null;
  notes: string;
  /** Left out when the file doesn't say: a new part is still to order. */
  status?: PartStatus;
}

type Field = 'name' | 'reference' | 'footprint' | 'quantity' | 'unitPrice' | 'supplier' | 'partNumber' | 'manufacturer' | 'mpn' | 'url' | 'notes' | 'status';

/**
 * The headings each column goes by, in the exports of board editors, assembly
 * houses and suppliers, and in both languages. The fields are looked for in
 * this order, so a manufacturer's part number is taken before a plain "part".
 */
const HEADINGS: Array<[Field, string[]]> = [
  ['partNumber', ['supplier part', 'supplier part number', 'supplier pn', 'distributor part number', 'sku', 'order code', 'stock code', 'n de pieza']],
  ['mpn', ['mpn', 'manufacturer part number', 'manufacture part number', 'manufacturer part', 'mfr part number', 'mfr part', 'mfg part number', 'part number', 'ref fabricante']],
  ['manufacturer', ['manufacturer', 'mfr', 'mfg', 'maker', 'fabricante']],
  ['reference', ['designator', 'designators', 'reference', 'references', 'ref', 'refs', 'refdes', 'ref des', 'customer no', 'customer part number', 'designador', 'referencia', 'referencias']],
  ['footprint', ['footprint', 'package', 'case', 'huella', 'encapsulado']],
  ['quantity', ['qty', 'quantity', 'order qty', 'count', 'cantidad', 'uds', 'unidades']],
  ['unitPrice', ['unit price', 'price', 'unit cost', 'cost', 'each', 'precio', 'precio unitario', 'coste']],
  ['supplier', ['supplier', 'vendor', 'distributor', 'shop', 'store', 'proveedor', 'tienda', 'distribuidor']],
  ['url', ['url', 'link', 'datasheet', 'enlace']],
  ['notes', ['notes', 'note', 'remarks', 'remark', 'notas', 'observaciones']],
  ['status', ['status', 'estado']],
  ['name', ['name', 'part', 'description', 'value', 'comment', 'item', 'component', 'nombre', 'descripcion', 'valor', 'componente', 'pieza']],
];

/** "LCSC Part #" and "Mouser Part Number": a supplier's own number for a part, under the supplier's name. */
const SUPPLIER_NUMBER = /^(.+?)[\s_-]*(?:part|p\/?n|sku|stock code|order code)\b/i;

/** Columns that board editors name after the supplier alone. */
const SUPPLIER_ALONE = new Set(['lcsc', 'jlcpcb', 'jlc']);

/** Words before "part number" that name no supplier: the maker's number, the customer's own, or any supplier's. */
const NOT_A_SUPPLIER = new Set([
  ...['manufacturer', 'manufacture', 'mfr', 'mfg', 'maker', 'fabricante'],
  ...['customer', 'internal', 'company', 'house', 'our', 'alternate', 'alternative', 'spare', 'item', 'component', 'description'],
  ...['supplier', 'distributor', 'vendor'],
]);

const STATUSES: Record<string, PartStatus> = {
  'to order': 'TO_ORDER',
  'por pedir': 'TO_ORDER',
  ordered: 'ORDERED',
  pedida: 'ORDERED',
  pedido: 'ORDERED',
  'in stock': 'IN_STOCK',
  'en stock': 'IN_STOCK',
  received: 'IN_STOCK',
  recibida: 'IN_STOCK',
};

const letters = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A heading as it is looked up. What it adds in brackets is left out: "Manufacturer(optional)", "Unit Price($)". */
const plain = (heading: string): string => letters(heading.replace(/[(（[][^)）\]]*[)）\]]/g, ' ')) || letters(heading);

/**
 * What the first row says about the file: which column holds each field, and
 * the supplier its part numbers belong to when a heading names one. A field no
 * heading names has no column.
 */
export function readHeader(header: readonly string[]): { columns: Partial<Record<Field, number>>; supplier: string } {
  const names = header.map(plain);
  const columns: Partial<Record<Field, number>> = {};
  let supplier = '';

  // A supplier's own heading first: nothing else would know "LCSC Part #".
  header.forEach((heading, at) => {
    const named = SUPPLIER_NUMBER.exec(heading.trim());
    // "LCSC#" is LCSC's.
    const name = SUPPLIER_ALONE.has(names[at]!) ? heading.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() : (named?.[1]?.trim() ?? '');
    if (columns.partNumber !== undefined || name === '' || NOT_A_SUPPLIER.has(plain(name))) return;
    columns.partNumber = at;
    supplier = name;
  });

  for (const [field, headings] of HEADINGS) {
    if (columns[field] !== undefined) continue;
    // The first of its headings that some free column has, so "value" wins over "comment" when both are there.
    for (const heading of headings) {
      const at = names.indexOf(heading);
      if (at !== -1 && !Object.values(columns).includes(at)) {
        columns[field] = at;
        break;
      }
    }
  }
  return { columns, supplier };
}

/** Which column holds each field, from the first row. */
export function columnsOf(header: readonly string[]): Partial<Record<Field, number>> {
  return readHeader(header).columns;
}

const cell = (row: readonly string[], at: number | undefined): string => (at === undefined ? '' : (row[at] ?? '').trim());

/** How many parts a row is, from its quantity or, without one, from how many places on the board it lists. */
function quantityOf(text: string, reference: string): number {
  const quantity = Number(text.replace(',', '.'));
  if (text !== '' && Number.isFinite(quantity) && quantity >= 0) return Math.min(Math.round(quantity), 1_000_000);
  const listed = reference.split(/[,;\s]+/).filter(Boolean).length;
  return Math.max(1, listed);
}

/**
 * The parts in a bill of materials read as rows of cells, its headings first.
 * A file without a heading it knows takes the first column for the name. Rows
 * with no name are left out. Part numbers under a supplier's own heading make
 * that supplier the part's, unless the row names another.
 */
export function partsFromRows(rows: ReadonlyArray<readonly string[]>): ImportedPart[] {
  const [header, ...body] = rows;
  if (!header) return [];
  const { columns, supplier } = readHeader(header);
  const known = Object.keys(columns).length > 0;
  const lines = known ? body : rows;
  const nameAt = columns.name ?? (known ? header.findIndex((_, index) => !Object.values(columns).includes(index)) : 0);

  return lines.flatMap(row => {
    const name = cell(row, nameAt === -1 ? undefined : nameAt).slice(0, 200);
    if (!name) return [];
    const reference = cell(row, columns.reference).slice(0, 2000);
    const partNumber = cell(row, columns.partNumber).slice(0, 80);
    const link = cell(row, columns.url);
    const status = STATUSES[plain(cell(row, columns.status))];
    return [
      {
        name,
        reference,
        footprint: cell(row, columns.footprint).slice(0, 160),
        quantity: quantityOf(cell(row, columns.quantity), reference),
        unitPrice: parseAmount(cell(row, columns.unitPrice).replace(/[^\d.,]/g, '')) ?? 0,
        supplier: (cell(row, columns.supplier) || (partNumber ? supplier : '')).slice(0, 80),
        partNumber,
        manufacturer: cell(row, columns.manufacturer).slice(0, 120),
        mpn: cell(row, columns.mpn).slice(0, 120),
        url: /^https?:\/\/\S+$/i.test(link) ? link.slice(0, 500) : null,
        notes: cell(row, columns.notes).slice(0, 500),
        ...(status ? { status } : {}),
      },
    ];
  });
}

/** The headings a list goes out with: the ones assembly houses and suppliers read, whatever language the page is in. */
const EXPORT_HEADINGS: Record<PartColumn, string> = {
  reference: 'Designator',
  name: 'Value',
  footprint: 'Footprint',
  quantity: 'Quantity',
  partNumber: 'Supplier Part #',
  manufacturer: 'Manufacturer',
  mpn: 'MPN',
  unitPrice: 'Unit Price',
  total: 'Total',
  supplier: 'Supplier',
  status: 'Status',
  notes: 'Notes',
};

const EXPORT_STATUSES: Record<PartStatus, string> = { TO_ORDER: 'To order', ORDERED: 'Ordered', IN_STOCK: 'In stock' };

type ExportedPart = Pick<PartDto, 'name' | 'reference' | 'footprint' | 'quantity' | 'unitPrice' | 'supplier' | 'partNumber' | 'manufacturer' | 'mpn' | 'url' | 'notes' | 'status'>;

/**
 * A parts list as rows of cells, its headings first: the columns given, in
 * their order, then the parts' links when any has one. When every part number
 * comes from one supplier, its column carries that supplier's name, as that
 * supplier's own files do ("LCSC Part #").
 */
export function rowsFromParts(parts: readonly ExportedPart[], columns: readonly PartColumn[]): string[][] {
  const numbered = [...new Set(parts.filter(part => part.partNumber !== '').map(part => part.supplier))];
  const numberHeading = numbered.length === 1 && numbered[0] !== '' ? `${numbered[0]} Part #` : EXPORT_HEADINGS.partNumber;
  const linked = parts.some(part => part.url);

  const text = (part: ExportedPart, column: PartColumn): string => {
    if (column === 'quantity') return String(part.quantity);
    if (column === 'unitPrice') return amountText(part.unitPrice);
    if (column === 'total') return amountText(lineTotal(part));
    if (column === 'status') return EXPORT_STATUSES[part.status];
    return part[column];
  };

  return [
    [...columns.map(column => (column === 'partNumber' ? numberHeading : EXPORT_HEADINGS[column])), ...(linked ? ['Link'] : [])],
    ...parts.map(part => [...columns.map(column => text(part, column)), ...(linked ? [part.url ?? ''] : [])]),
  ];
}

/** Rows of cells as CSV text: a cell with a comma, a quote or a line break goes in quotes. */
export function toCsv(rows: ReadonlyArray<readonly string[]>): string {
  const quoted = (value: string): string => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return `${rows.map(row => row.map(quoted).join(',')).join('\n')}\n`;
}
