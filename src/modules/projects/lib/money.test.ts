import { describe, expect, it } from 'vitest';

import { CURRENCIES, amountText, defaultCurrency, formatLineTotal, formatMoney, formatUnitPrice, isCurrency, lineTotal, parseAmount, totalCost } from './money';

/** Intl puts a no-break space between an amount and its sign: a plain one reads the same in a test. */
const plain = (text: string) => text.replace(/[  ]/g, ' ');

describe('lineTotal and totalCost', () => {
  it('multiply without the errors of binary fractions', () => {
    expect(lineTotal({ quantity: 3, unitPrice: 0.1 })).toBe(0.3);
    expect(lineTotal({ quantity: 100, unitPrice: 0.0034 })).toBe(0.34);
  });

  it('add up every line', () => {
    expect(
      totalCost([
        { quantity: 100, unitPrice: 0.0034 },
        { quantity: 1, unitPrice: 4.25 },
        { quantity: 3, unitPrice: 0.1 },
      ]),
    ).toBe(4.89);
    expect(totalCost([])).toBe(0);
  });
});

describe('formatMoney', () => {
  it('writes an amount as the language does', () => {
    expect(plain(formatMoney(72.15, 'EUR', 'es'))).toBe('72,15 €');
    expect(formatMoney(72.15, 'USD', 'en')).toBe('$72.15');
    expect(formatMoney(1234.5, 'EUR', 'en')).toBe('€1,234.50');
    expect(formatMoney(1500, 'JPY', 'en')).toBe('¥1,500');
  });
});

describe('formatUnitPrice', () => {
  it('shows up to four decimals when a price needs them', () => {
    expect(formatUnitPrice(0.0034, 'EUR', 'en')).toBe('€0.0034');
    expect(formatUnitPrice(4.25, 'EUR', 'en')).toBe('€4.25');
    expect(formatUnitPrice(4, 'EUR', 'en')).toBe('€4.00');
    expect(formatUnitPrice(0.5, 'JPY', 'en')).toBe('¥0.5');
  });
});

describe('formatLineTotal', () => {
  it('reads as money, and never as nothing for a line that costs something', () => {
    expect(formatLineTotal(11.85, 'EUR', 'en')).toBe('€11.85');
    expect(formatLineTotal(0, 'EUR', 'en')).toBe('€0.00');
    expect(formatLineTotal(0.0042, 'EUR', 'en')).toBe('€0.0042');
    expect(formatLineTotal(0.0136, 'EUR', 'en')).toBe('€0.01');
    expect(formatLineTotal(0.4, 'JPY', 'en')).toBe('¥0.4');
  });
});

describe('parseAmount', () => {
  it('reads a comma or a point as the decimals', () => {
    expect(parseAmount('1,20')).toBe(1.2);
    expect(parseAmount('1.20')).toBe(1.2);
    expect(parseAmount(' 12 ')).toBe(12);
    expect(parseAmount('.5')).toBe(0.5);
    expect(parseAmount('1 000,50')).toBe(1000.5);
  });

  it('refuses what is not an amount of zero or more', () => {
    for (const text of ['', 'abc', '-1', '1,2,3', '12€', '100000000']) expect(parseAmount(text), text).toBeNull();
  });
});

describe('amountText', () => {
  it('keeps two decimals, or the four a small price has, and none for a whole amount', () => {
    expect(amountText(12)).toBe('12');
    expect(amountText(12.5)).toBe('12.50');
    expect(amountText(1.23)).toBe('1.23');
    expect(amountText(0.0034)).toBe('0.0034');
    expect(amountText(0.005)).toBe('0.005');
  });

  it('gives text that reads back as the same amount', () => {
    for (const amount of [0, 0.02, 4.25, 12.5, 0.0034, 1999.99]) expect(parseAmount(amountText(amount))).toBe(amount);
  });
});

describe('currencies', () => {
  it('knows its own list and nothing else', () => {
    expect(isCurrency('EUR')).toBe(true);
    expect(isCurrency('USD')).toBe(true);
    expect(isCurrency('eur')).toBe(false);
    expect(isCurrency('XYZ')).toBe(false);
    expect(isCurrency(5)).toBe(false);
  });

  it('lists only codes Intl can format', () => {
    for (const currency of CURRENCIES) expect(() => formatMoney(1, currency, 'en'), currency).not.toThrow();
    expect(new Set(CURRENCIES).size).toBe(CURRENCIES.length);
  });

  it('starts an account in euros in Spanish and in dollars otherwise', () => {
    expect(defaultCurrency('es')).toBe('EUR');
    expect(defaultCurrency('en')).toBe('USD');
    expect(defaultCurrency(null)).toBe('USD');
  });
});
