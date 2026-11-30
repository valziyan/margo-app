/** Money and number display. */
export function money(n: number, currency: string, dp = 2): string {
  if (!Number.isFinite(n)) return '–';
  const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return `${n < 0 ? '−' : ''}${currency}${abs}`;
}

export function pct(n: number): string {
  return Number.isFinite(n) ? `${(Math.round(n * 10) / 10).toLocaleString('en-US')}%` : '–';
}

export function qty(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}
