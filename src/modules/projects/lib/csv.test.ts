import { describe, expect, it } from 'vitest';

import { columnsOf, partsFromRows, readHeader, rowsFromParts, toCsv, type ImportedPart } from './csv';

/** A part as the importer gives it, with every field it leaves empty. */
const part = (fields: Partial<ImportedPart> & { name: string }): ImportedPart => ({
  reference: '',
  footprint: '',
  quantity: 1,
  unitPrice: 0,
  supplier: '',
  partNumber: '',
  manufacturer: '',
  mpn: '',
  url: null,
  notes: '',
  ...fields,
});

describe('columnsOf', () => {
  it('finds each field by its heading', () => {
    expect(columnsOf(['Reference', 'Value', 'Qty', 'Unit Price', 'Supplier', 'URL'])).toEqual({
      reference: 0,
      name: 1,
      quantity: 2,
      unitPrice: 3,
      supplier: 4,
      url: 5,
    });
  });

  it('reads headings in Spanish, with or without accents', () => {
    expect(columnsOf(['Descripción', 'Cantidad', 'Precio unitario', 'Proveedor', 'Enlace', 'Referencia', 'Huella', 'Fabricante', 'Notas'])).toEqual({
      name: 0,
      quantity: 1,
      unitPrice: 2,
      supplier: 3,
      url: 4,
      reference: 5,
      footprint: 6,
      manufacturer: 7,
      notes: 8,
    });
  });

  it('reads the columns of a board editor’s export', () => {
    expect(columnsOf(['Reference', 'Value', 'Datasheet', 'Footprint', 'Qty', 'DNP'])).toEqual({ reference: 0, name: 1, url: 2, footprint: 3, quantity: 4 });
    expect(columnsOf(['Designator', 'Comment', 'Footprint'])).toEqual({ reference: 0, name: 1, footprint: 2 });
  });

  it('reads the layout an assembly house takes', () => {
    expect(columnsOf(['Designator', 'Footprint', 'Quantity', 'Value', 'LCSC Part #'])).toEqual({ reference: 0, footprint: 1, quantity: 2, name: 3, partNumber: 4 });
  });

  it('reads a supplier’s own export, with the maker’s number apart from the supplier’s', () => {
    const header = ['LCSC Part Number', 'Manufacture Part Number', 'Manufacturer', 'Customer NO.', 'Package', 'Description', 'RoHS', 'Order Qty.', 'Min\\Mult Order Qty.', 'Unit Price($)', 'Order Price($)'];
    expect(columnsOf(header)).toEqual({ partNumber: 0, mpn: 1, manufacturer: 2, reference: 3, footprint: 4, name: 5, quantity: 7, unitPrice: 9 });
  });

  it('reads a supplier’s template, where headings say in brackets what is optional', () => {
    const header = ['Quantity', 'Manufacture Part Number', 'Manufacturer(optional)', 'Description(optional)', 'LCSC Part Number(optional)', 'Package(optional)', 'Customer Part Number(optional)'];
    expect(columnsOf(header)).toEqual({ quantity: 0, mpn: 1, manufacturer: 2, name: 3, partNumber: 4, footprint: 5, reference: 6 });
    expect(columnsOf(['Comment', 'Designator', 'Footprint', 'JLCPCB Part #（optional）'])).toEqual({ name: 0, reference: 1, footprint: 2, partNumber: 3 });
    expect(columnsOf(['Name', 'Qty (pcs)', 'Price [EUR]'])).toEqual({ name: 0, quantity: 1, unitPrice: 2 });
  });

  it('finds nothing in a row that is not headings', () => {
    expect(columnsOf(['M3x8 screw', '4'])).toEqual({});
  });
});

describe('readHeader', () => {
  it('names the supplier a column of part numbers belongs to', () => {
    expect(readHeader(['Value', 'LCSC Part #']).supplier).toBe('LCSC');
    expect(readHeader(['Value', 'Mouser Part Number']).supplier).toBe('Mouser');
    expect(readHeader(['Value', 'Digi-Key Part #']).supplier).toBe('Digi-Key');
    expect(readHeader(['Value', 'LCSC'])).toEqual({ columns: { name: 0, partNumber: 1 }, supplier: 'LCSC' });
    expect(readHeader(['Value', 'LCSC#'])).toEqual({ columns: { name: 0, partNumber: 1 }, supplier: 'LCSC' });
    expect(readHeader(['Comment', 'JLCPCB Part #（optional）']).supplier).toBe('JLCPCB');
  });

  it('takes no supplier from a maker’s number, a customer’s or a plain one', () => {
    expect(readHeader(['Value', 'Manufacturer Part Number'])).toEqual({ columns: { name: 0, mpn: 1 }, supplier: '' });
    expect(readHeader(['Value', 'Customer Part Number'])).toEqual({ columns: { name: 0, reference: 1 }, supplier: '' });
    expect(readHeader(['Value', 'Supplier Part #'])).toEqual({ columns: { name: 0, partNumber: 1 }, supplier: '' });
    expect(readHeader(['Value', 'Part Number'])).toEqual({ columns: { name: 0, mpn: 1 }, supplier: '' });
    expect(readHeader(['Value', 'Internal Part Number'])).toEqual({ columns: { name: 0 }, supplier: '' });
  });
});

describe('partsFromRows', () => {
  it('reads a bill of materials, leaving out the rows with no name', () => {
    const rows = [
      ['Reference', 'Value', 'Qty', 'Unit Price', 'Supplier', 'URL'],
      ['R1, R2', '10k resistor', '2', '0,02 €', 'Mouser', 'https://example.com/r'],
      ['', '', '', '', '', ''],
      ['U1', 'ESP32-S3-WROOM-1', '1', '$4.25', '', 'see the datasheet'],
    ];
    expect(partsFromRows(rows)).toEqual([
      part({ name: '10k resistor', reference: 'R1, R2', quantity: 2, unitPrice: 0.02, supplier: 'Mouser', url: 'https://example.com/r' }),
      part({ name: 'ESP32-S3-WROOM-1', reference: 'U1', quantity: 1, unitPrice: 4.25 }),
    ]);
  });

  it('reads a component list for an assembly house, and gives its part numbers their supplier', () => {
    const rows = [
      ['Designator', 'Footprint', 'Quantity', 'Value', 'LCSC Part #'],
      ['C1, C2, C3', '0402', '3', '100n', 'C1525'],
      ['U1', 'QFN-56_7x7mm', '1', 'RP2040', 'C2040'],
      ['J9', 'TestPoint', '1', 'TP', ''],
    ];
    expect(partsFromRows(rows)).toEqual([
      part({ name: '100n', reference: 'C1, C2, C3', footprint: '0402', quantity: 3, supplier: 'LCSC', partNumber: 'C1525' }),
      part({ name: 'RP2040', reference: 'U1', footprint: 'QFN-56_7x7mm', quantity: 1, supplier: 'LCSC', partNumber: 'C2040' }),
      // A part with no number is not that supplier's.
      part({ name: 'TP', reference: 'J9', footprint: 'TestPoint', quantity: 1 }),
    ]);
  });

  it('keeps the supplier a row names over the one its heading does', () => {
    const [first] = partsFromRows([
      ['Value', 'LCSC Part #', 'Supplier'],
      ['10u', 'C19702', 'JLCPCB'],
    ]);
    expect(first).toMatchObject({ supplier: 'JLCPCB', partNumber: 'C19702' });
  });

  it('reads where a part stands when the file says', () => {
    const parts = partsFromRows([
      ['Name', 'Status'],
      ['Regulator', 'Ordered'],
      ['Crystal', 'In stock'],
      ['Header', 'por pedir'],
      ['Switch', 'somewhere'],
    ]);
    expect(parts.map(row => row.status)).toEqual(['ORDERED', 'IN_STOCK', 'TO_ORDER', undefined]);
  });

  it('counts the references when there is no quantity', () => {
    expect(
      partsFromRows([
        ['Designator', 'Comment'],
        ['C1 C2 C3', '100nF'],
        ['U2', 'LDO 3.3 V'],
      ]),
    ).toMatchObject([
      { name: '100nF', quantity: 3 },
      { name: 'LDO 3.3 V', quantity: 1 },
    ]);
  });

  it('takes the first column for the name when no heading is known', () => {
    expect(
      partsFromRows([
        ['M3x8 screw', '4'],
        ['Heat-set insert', '4'],
      ]),
    ).toMatchObject([
      { name: 'M3x8 screw', quantity: 1, unitPrice: 0 },
      { name: 'Heat-set insert', quantity: 1, unitPrice: 0 },
    ]);
  });

  it('keeps what it reads within what a part can hold', () => {
    const [first] = partsFromRows([
      ['Name', 'Qty', 'Price', 'Supplier', 'Designator'],
      ['x'.repeat(300), '2.6', 'free', 'y'.repeat(200), Array.from({ length: 900 }, (_, index) => `C${index}`).join(', ')],
    ]);
    expect(first).toMatchObject({ quantity: 3, unitPrice: 0 });
    expect(first!.name).toHaveLength(200);
    expect(first!.supplier).toHaveLength(80);
    expect(first!.reference).toHaveLength(2000);
  });

  it('reads nothing from an empty file', () => {
    expect(partsFromRows([])).toEqual([]);
    expect(partsFromRows([['Name', 'Qty']])).toEqual([]);
  });
});

describe('rowsFromParts', () => {
  const parts = partsFromRows([
    ['Designator', 'Footprint', 'Quantity', 'Value', 'LCSC Part #'],
    ['C1, C2, C3', '0402', '3', '100n', 'C1525'],
    ['U1', 'QFN-56_7x7mm', '1', 'RP2040', 'C2040'],
  ]).map(row => ({ ...row, status: 'TO_ORDER' as const }));

  it('writes the columns asked for, under the headings an assembly house reads', () => {
    expect(rowsFromParts(parts, ['reference', 'footprint', 'quantity', 'name', 'partNumber'])).toEqual([
      ['Designator', 'Footprint', 'Quantity', 'Value', 'LCSC Part #'],
      ['C1, C2, C3', '0402', '3', '100n', 'C1525'],
      ['U1', 'QFN-56_7x7mm', '1', 'RP2040', 'C2040'],
    ]);
  });

  it('names no supplier over part numbers from several', () => {
    const mixed = [parts[0]!, { ...parts[1]!, supplier: 'Mouser' }];
    expect(rowsFromParts(mixed, ['name', 'partNumber', 'supplier'])[0]).toEqual(['Value', 'Supplier Part #', 'Supplier']);
  });

  it('writes prices, totals and where each part stands as plain text', () => {
    const priced = [{ ...parts[0]!, unitPrice: 0.0034, status: 'ORDERED' as const }];
    expect(rowsFromParts(priced, ['name', 'unitPrice', 'total', 'status'])).toEqual([
      ['Value', 'Unit Price', 'Total', 'Status'],
      ['100n', '0.0034', '0.0102', 'Ordered'],
    ]);
  });

  it('adds the links when a part has one', () => {
    const linked = [{ ...parts[0]!, url: 'https://example.com/c1525' }, parts[1]!];
    expect(rowsFromParts(linked, ['name'])).toEqual([
      ['Value', 'Link'],
      ['100n', 'https://example.com/c1525'],
      ['RP2040', ''],
    ]);
  });

  it('comes back the same through an import', () => {
    const columns = ['reference', 'name', 'footprint', 'quantity', 'partNumber', 'manufacturer', 'mpn', 'unitPrice', 'supplier', 'status', 'notes'] as const;
    const full = [{ ...parts[0]!, manufacturer: 'Samsung', mpn: 'CL05B104KO5NNNC', unitPrice: 0.0034, notes: 'X7R', status: 'IN_STOCK' as const, url: 'https://example.com/c1525' }];
    expect(partsFromRows(rowsFromParts(full, [...columns]))).toEqual(full);
  });
});

describe('toCsv', () => {
  it('quotes a cell that has a comma, a quote or a line break', () => {
    expect(
      toCsv([
        ['Designator', 'Value'],
        ['C1, C2', '100n'],
        ['SW1', '6 mm "tact" switch'],
        ['J1', 'two\nlines'],
      ]),
    ).toBe('Designator,Value\n"C1, C2",100n\nSW1,"6 mm ""tact"" switch"\nJ1,"two\nlines"\n');
  });
});
