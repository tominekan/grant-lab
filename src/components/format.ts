/** "$32k", "$4.5k", "−$4k". Money is whole dollars. */
export function formatMoney(dollars: number): string {
  const sign = dollars < 0 ? '−' : '';
  const k = Math.abs(dollars) / 1000;
  const rounded = k >= 10 || Number.isInteger(k) ? Math.round(k) : Math.round(k * 10) / 10;
  return `${sign}$${rounded}k`;
}

/** Signed delta with a real minus sign: "+3", "−2", "0". */
export function formatDelta(n: number): string {
  if (n === 0) return '0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}
