/** Prices and totals. Kept free of React so it can be tested directly. */

/** The currencies an account can price its parts in, the commonest first. */
export const CURRENCIES = [
  'EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD', 'CNY', 'HKD', 'SGD', 'KRW', 'INR',
  'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'TRY', 'ILS', 'AED', 'ZAR', 'MXN', 'BRL', 'ARS', 'CLP', 'COP',
] as const;

export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value);
}

/** The currency an account starts with, from the language it uses: euros in Spanish, dollars otherwise. */
export function defaultCurrency(locale: string | null | undefined): Currency {
  return locale === 'es' ? 'EUR' : 'USD';
}

/** Prices are kept to a ten-thousandth, so a resistor at 0.0034 adds up right. */
const SCALE = 10_000;

const scaled = (amount: number): number => Math.round(amount * SCALE);

/** What a line of parts costs: the price of one, times how many. */
export function lineTotal(part: { quantity: number; unitPrice: number }): number {
  return (scaled(part.unitPrice) * part.quantity) / SCALE;
}

export function totalCost(parts: ReadonlyArray<{ quantity: number; unitPrice: number }>): number {
  return parts.reduce((sum, part) => sum + scaled(part.unitPrice) * part.quantity, 0) / SCALE;
}

/** "€72.15" or "72,15 €", as the reader's language writes it. */
export function formatMoney(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}

/** The price of one part: the currency's usual decimals, and up to four when it is smaller than that shows. */
export function formatUnitPrice(amount: number, currency: string, locale: string): string {
  const usual = new Intl.NumberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: usual, maximumFractionDigits: Math.max(usual, 4) }).format(amount);
}

/** What a line of parts costs. A line too cheap to show in the currency's usual decimals gets the ones it needs, so it never reads as nothing. */
export function formatLineTotal(amount: number, currency: string, locale: string): string {
  const usual = new Intl.NumberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return amount > 0 && Number(amount.toFixed(usual)) === 0 ? formatUnitPrice(amount, currency, locale) : formatMoney(amount, currency, locale);
}

/**
 * An amount as someone types it, with a comma or a point for the decimals:
 * "1,20" and "1.20" are both 1.2. Null when it isn't an amount of zero or more.
 */
export function parseAmount(text: string): number | null {
  const cleaned = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) && amount >= 0 && amount <= 99_999_999 ? amount : null;
}

/** An amount for a field: no trailing zeros beyond two decimals, and a point for the decimals. */
export function amountText(amount: number): string {
  const text = amount.toFixed(4).replace(/0{1,2}$/, '');
  return text.endsWith('.00') ? text.slice(0, -3) : text;
}
