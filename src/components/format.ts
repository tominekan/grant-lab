/** "$32k", "$10.6k", "$300", "−$4k": to the nearest $100, so amounts shown next to each other add up. */
export function formatMoney(dollars: number): string {
  const sign = dollars < 0 ? '−' : '';
  const hundreds = Math.round(Math.abs(dollars) / 100);
  return hundreds < 10 ? `${sign}$${hundreds * 100}` : `${sign}$${hundreds / 10}k`;
}

/** Signed delta with a real minus sign: "+3", "−2", "0". */
export function formatDelta(n: number): string {
  if (n === 0) return '0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}
