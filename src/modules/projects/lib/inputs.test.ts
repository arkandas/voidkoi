import { describe, expect, it } from 'vitest';

import { MISSING, readIds, readPart, readProject } from './inputs';
import { INVALID } from './validate';

describe('readPart', () => {
  it('reads every field a part has, under the names of its columns', () => {
    expect(
      readPart({
        name: ' 100n ',
        reference: 'C1, C2',
        footprint: '0402',
        quantity: 2,
        unitPrice: 0.0034,
        supplier: 'LCSC',
        partNumber: ' C1525 ',
        manufacturer: 'Samsung',
        mpn: 'CL05B104KO5NNNC',
        url: 'https://example.com/c1525',
        notes: 'X7R',
        status: 'ORDERED',
      }),
    ).toEqual({
      name: '100n',
      reference: 'C1, C2',
      footprint: '0402',
      quantity: 2,
      unit_price: 0.0034,
      supplier: 'LCSC',
      part_number: 'C1525',
      manufacturer: 'Samsung',
      mpn: 'CL05B104KO5NNNC',
      url: 'https://example.com/c1525',
      notes: 'X7R',
      status: 'ORDERED',
    });
  });

  it('changes only what it is sent', () => {
    expect(readPart({ status: 'IN_STOCK' })).toEqual({ status: 'IN_STOCK' });
    expect(readPart({ footprint: '' })).toEqual({ footprint: '' });
    expect(readPart({})).toEqual({});
  });

  it('wants a name when one is sent', () => {
    expect(readPart({ name: '   ' })).toBe(MISSING);
    expect(readPart({ name: 5 })).toBe(MISSING);
  });

  it('takes a whole board’s designators in one part', () => {
    const designators = Array.from({ length: 300 }, (_, index) => `C${index + 1}`).join(', ');
    expect(readPart({ reference: designators })).toEqual({ reference: designators });
  });

  it('refuses text longer than its column', () => {
    const fields = { reference: 2000, footprint: 160, supplier: 80, partNumber: 80, manufacturer: 120, mpn: 120, notes: 500 };
    for (const [field, max] of Object.entries(fields)) {
      expect(readPart({ [field]: 'x'.repeat(max) }), field).not.toBe(INVALID);
      expect(readPart({ [field]: 'x'.repeat(max + 1) }), field).toBe(INVALID);
    }
  });

  it('refuses what a field can’t hold', () => {
    for (const body of [{ footprint: 5 }, { quantity: 1.5 }, { quantity: '2' }, { unitPrice: -1 }, { unitPrice: '0.5' }, { url: 'ftp://example.com' }, { status: 'LOST' }, { notes: ['a'] }]) {
      expect(readPart(body), JSON.stringify(body)).toBe(INVALID);
    }
  });
});

describe('readProject', () => {
  it('keeps the columns a parts list shows, with what a part is always among them', () => {
    expect(readProject({ partColumns: ['partNumber', 'name', 'quantity'] })).toEqual({ part_columns: ['partNumber', 'name', 'quantity'] });
    expect(readProject({ partColumns: ['quantity', 'status'] })).toEqual({ part_columns: ['name', 'quantity', 'status'] });
  });

  it('takes an empty list for the columns with something in them', () => {
    expect(readProject({ partColumns: [] })).toEqual({ part_columns: [] });
  });

  it('refuses columns it doesn’t know', () => {
    expect(readProject({ partColumns: ['name', 'colour'] })).toBe(INVALID);
    expect(readProject({ partColumns: 'name' })).toBe(INVALID);
  });
});

describe('readIds', () => {
  it('reads the ids a request names, each once', () => {
    expect(readIds([3, 1, 3, 2], 10)).toEqual([3, 1, 2]);
  });

  it('reads none when none are sent', () => {
    expect(readIds(undefined, 10)).toEqual([]);
    expect(readIds(null, 10)).toEqual([]);
    expect(readIds([], 10)).toEqual([]);
  });

  it('refuses what is no id, and more ids than it may take', () => {
    for (const value of [[1, '2'], [0], [-4], [1.5], '1,2', { 0: 1 }]) expect(readIds(value, 10), JSON.stringify(value)).toBe(INVALID);
    expect(readIds([1, 2, 3], 2)).toBe(INVALID);
  });
});
