import { describe, expect, it } from 'vitest';

import { PART_COLUMNS, cleanColumns, columnsWithContent, fitColumns, leastWidth, nextSort, shownColumns, sortParts, type PartCells } from './part-columns';

const part = (fields: Partial<PartCells>): PartCells => ({
  name: 'Part',
  reference: '',
  footprint: '',
  partNumber: '',
  manufacturer: '',
  mpn: '',
  supplier: '',
  notes: '',
  quantity: 1,
  unitPrice: 0,
  status: 'TO_ORDER',
  ...fields,
});

describe('columnsWithContent', () => {
  it('shows what a part is, how many and where it stands for a bare list', () => {
    expect(columnsWithContent([part({ name: 'M3 screws' })])).toEqual(['name', 'quantity', 'status']);
    expect(columnsWithContent([])).toEqual(['name', 'quantity', 'status']);
  });

  it('shows designators, footprints and part numbers for a board’s components', () => {
    const parts = [part({ name: '100n', reference: 'C1, C2', footprint: '0402', partNumber: 'C1525', supplier: 'LCSC' }), part({ name: 'RP2040', reference: 'U1' })];
    expect(columnsWithContent(parts)).toEqual(['reference', 'name', 'footprint', 'quantity', 'partNumber', 'supplier', 'status']);
  });

  it('shows prices and totals once a part has a price', () => {
    expect(columnsWithContent([part({ name: 'Filament', unitPrice: 19.9, supplier: 'Shop' }), part({ name: 'Screws' })])).toEqual(['name', 'quantity', 'unitPrice', 'total', 'supplier', 'status']);
  });
});

describe('cleanColumns', () => {
  it('keeps known columns once each, in the order given', () => {
    expect(cleanColumns(['status', 'name', 'status', 'quantity'])).toEqual(['status', 'name', 'quantity']);
  });

  it('always keeps what a part is', () => {
    expect(cleanColumns(['quantity', 'status'])).toEqual(['name', 'quantity', 'status']);
  });

  it('takes an empty list as no choice at all', () => {
    expect(cleanColumns([])).toEqual([]);
  });

  it('refuses anything that is not a list of columns', () => {
    for (const value of [['name', 'price'], ['name', 5], 'name', null, undefined, { name: true }]) expect(cleanColumns(value), JSON.stringify(value)).toBeNull();
  });
});

describe('shownColumns', () => {
  const parts = [part({ reference: 'R1', unitPrice: 0.01 })];

  it('shows the project’s own choice', () => {
    expect(shownColumns(['name', 'notes'], parts)).toEqual(['name', 'notes']);
  });

  it('falls back to the columns with something in them', () => {
    expect(shownColumns([], parts)).toEqual(['reference', 'name', 'quantity', 'unitPrice', 'total', 'status']);
    expect(shownColumns(['gone'], parts)).toEqual(['reference', 'name', 'quantity', 'unitPrice', 'total', 'status']);
  });

  it('knows every column it can show', () => {
    expect(new Set(PART_COLUMNS).size).toBe(PART_COLUMNS.length);
  });
});

describe('nextSort', () => {
  it('goes up, then down, then back to the list’s own order', () => {
    const up = nextSort(null, 'reference');
    expect(up).toEqual({ column: 'reference', descending: false });
    const down = nextSort(up, 'reference');
    expect(down).toEqual({ column: 'reference', descending: true });
    expect(nextSort(down, 'reference')).toBeNull();
  });

  it('starts upward on another column', () => {
    expect(nextSort({ column: 'reference', descending: true }, 'quantity')).toEqual({ column: 'quantity', descending: false });
  });
});

describe('sortParts', () => {
  const names = (parts: PartCells[]) => parts.map(row => row.name);

  it('leaves the list as it is when nothing is sorted', () => {
    const parts = [part({ name: 'b' }), part({ name: 'a' })];
    expect(names(sortParts(parts, null, 'en'))).toEqual(['b', 'a']);
  });

  it('reads the numbers inside designators', () => {
    const parts = [part({ name: 'ten', reference: 'C10' }), part({ name: 'two', reference: 'C2' }), part({ name: 'r', reference: 'R1' }), part({ name: 'one', reference: 'C1, C20' })];
    expect(names(sortParts(parts, { column: 'reference', descending: false }, 'en'))).toEqual(['one', 'two', 'ten', 'r']);
    expect(names(sortParts(parts, { column: 'reference', descending: true }, 'en'))).toEqual(['r', 'ten', 'two', 'one']);
  });

  it('puts parts with nothing in the column last, whichever way it sorts', () => {
    const parts = [part({ name: 'none' }), part({ name: 'b', supplier: 'Mouser' }), part({ name: 'a', supplier: 'LCSC' })];
    expect(names(sortParts(parts, { column: 'supplier', descending: false }, 'en'))).toEqual(['a', 'b', 'none']);
    expect(names(sortParts(parts, { column: 'supplier', descending: true }, 'en'))).toEqual(['b', 'a', 'none']);
  });

  it('sorts quantities, prices and totals as numbers', () => {
    const parts = [part({ name: 'many', quantity: 100, unitPrice: 0.01 }), part({ name: 'few', quantity: 9, unitPrice: 2 }), part({ name: 'one', quantity: 1, unitPrice: 5 })];
    expect(names(sortParts(parts, { column: 'quantity', descending: false }, 'en'))).toEqual(['one', 'few', 'many']);
    expect(names(sortParts(parts, { column: 'unitPrice', descending: true }, 'en'))).toEqual(['one', 'few', 'many']);
    expect(names(sortParts(parts, { column: 'total', descending: false }, 'en'))).toEqual(['many', 'one', 'few']);
  });

  it('sorts by where parts stand: to order, ordered, in stock', () => {
    const parts = [part({ name: 'here', status: 'IN_STOCK' }), part({ name: 'needed', status: 'TO_ORDER' }), part({ name: 'coming', status: 'ORDERED' })];
    expect(names(sortParts(parts, { column: 'status', descending: false }, 'en'))).toEqual(['needed', 'coming', 'here']);
  });

  it('keeps parts that tie in the order they had', () => {
    const parts = [part({ name: 'first', quantity: 2 }), part({ name: 'second', quantity: 2 }), part({ name: 'third', quantity: 1 })];
    expect(names(sortParts(parts, { column: 'quantity', descending: true }, 'en'))).toEqual(['first', 'second', 'third']);
  });
});

describe('leastWidth', () => {
  it('adds up the columns, the gaps between them and what a row has at its ends', () => {
    expect(leastWidth(['name', 'quantity', 'status'])).toBe(26);
    expect(leastWidth([...PART_COLUMNS])).toBe(85.5);
  });
});

describe('fitColumns', () => {
  it('keeps every column in the row when there is room', () => {
    expect(fitColumns(PART_COLUMNS, 85.5)).toEqual({ row: [...PART_COLUMNS], under: [] });
    expect(fitColumns(['reference', 'name', 'quantity', 'status'], 40)).toEqual({ row: ['reference', 'name', 'quantity', 'status'], under: [] });
  });

  it('puts the least needed columns under the part first', () => {
    expect(fitColumns(PART_COLUMNS, 85)).toEqual({ row: PART_COLUMNS.filter(column => column !== 'notes'), under: ['notes'] });
    // A laptop screen with every column on.
    expect(fitColumns(PART_COLUMNS, 66.875)).toEqual({
      row: ['reference', 'name', 'footprint', 'quantity', 'partNumber', 'unitPrice', 'total', 'supplier', 'status'],
      under: ['manufacturer', 'mpn', 'notes'],
    });
  });

  it('keeps a narrow column that fits after a wider one left', () => {
    // The unit price doesn't fit beside the total here, and the part number does.
    expect(fitColumns(PART_COLUMNS, 45.875)).toEqual({
      row: ['reference', 'name', 'quantity', 'partNumber', 'total', 'status'],
      under: ['footprint', 'manufacturer', 'mpn', 'unitPrice', 'supplier', 'notes'],
    });
  });

  it('never takes what a part is, how many and where it stands out of the row', () => {
    expect(fitColumns(PART_COLUMNS, 10)).toEqual({
      row: ['name', 'quantity', 'status'],
      under: ['reference', 'footprint', 'partNumber', 'manufacturer', 'mpn', 'unitPrice', 'total', 'supplier', 'notes'],
    });
  });

  it('keeps the list’s own order in the row and under it', () => {
    expect(fitColumns(['partNumber', 'notes', 'reference', 'name', 'mpn', 'quantity', 'status'], 45)).toEqual({
      row: ['partNumber', 'reference', 'name', 'quantity', 'status'],
      under: ['notes', 'mpn'],
    });
  });
});
