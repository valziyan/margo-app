/** Money and number display. Money takes a currency code (or a symbol saved by an older version). */
import { currencyOf } from '../core/currency';

/** Symbol as written before an amount. Letter codes such as AED get a space. */
export function symbolOf(currency: string): string {
  const { symbol } = currencyOf(currency);
  return /^[A-Z]{3}$/.test(symbol) ? `${symbol} ` : symbol;
}

/** Digits of an amount, without its sign or symbol. */
export function amountText(n: number, currency: string, dp = currencyOf(currency).dp): string {
  return Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** A cost or total, with the currency's usual decimals. */
export function money(n: number, currency: string, dp?: number): string {
  if (!Number.isFinite(n)) return '–';
  const abs = Math.abs(n);
  // A tiny cost must not read as free.
  const tiny = dp == null && abs > 0 && abs < 0.5 / 10 ** currencyOf(currency).dp;
  const digits = tiny ? Math.min(12, 2 - Math.floor(Math.log10(abs))) : dp;
  return `${n < 0 ? '−' : ''}${symbolOf(currency)}${amountText(n, currency, digits)}`;
}

/** A selling price: ₱150 stays whole, $2.50 keeps its cents. */
export function price(n: number, currency: string): string {
  return money(n, currency, Number.isInteger(Math.round(n * 1000) / 1000) ? 0 : undefined);
}

/** Cost of one gram, ml or piece. Small amounts need more digits to mean anything. */
export function unitMoney(n: number, currency: string): string {
  return money(n, currency, n > 0 && n < 1 ? 3 : Math.max(2, currencyOf(currency).dp));
}

export function pct(n: number): string {
  return Number.isFinite(n) ? `${(Math.round(n * 10) / 10).toLocaleString('en-US')}%` : '–';
}

export function qty(n: number): string {
  // 0.125 of a box must not read as 0.13, or 0.004 kg as nothing.
  return n.toLocaleString('en-US', Math.abs(n) < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 2 });
}

/** "₱48 of every ₱100 you sell is profit." */
export function marginWords(margin: number, currency: string): string {
  const s = symbolOf(currency);
  if (!Number.isFinite(margin)) return '';
  if (margin < 0) return 'You lose money on each one.';
  return `${s}${Math.round(margin)} of every ${s}100 you sell is profit.`;
}

/** Like marginWords, for a full cost that leaves out monthly bills. */
export function beforeBillsWords(share: number, currency: string): string {
  const s = symbolOf(currency);
  if (!Number.isFinite(share)) return '';
  if (share < 0) return 'You lose money on each one.';
  return `${s}${Math.round(share)} of every ${s}100 is left for bills and profit.`;
}

/** Like marginWords, for a cost that counts only ingredients and packaging. */
export function leftWords(share: number, currency: string): string {
  const s = symbolOf(currency);
  if (!Number.isFinite(share)) return '';
  if (share < 0) return 'This price does not even cover the ingredients and packaging.';
  return `${s}${Math.round(share)} of every ${s}100 is left for gas, your time, bills and profit.`;
}
