// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChart, LineChart } from '../../src/components/charts';
import type { ChartSpec } from '../../src/game/views';

type Bars = Extract<ChartSpec, { kind: 'bars' }>;
type Line = Extract<ChartSpec, { kind: 'line' }>;

const bars = (values: number[]): Bars => ({
  kind: 'bars',
  title: 'Share',
  rows: values.map((v, i) => ({ label: `Row ${i}`, value: v, display: `D${i}`, tone: 'ink' as const })),
});
const line = (n: number, yFormat: Line['yFormat'] = 'percent'): Line => ({
  kind: 'line',
  title: 'Trust',
  yFormat,
  points: Array.from({ length: n }, (_, i) => ({ x: i, y: 0.4 + i * 0.03 })),
});

/** Percent widths from inline styles (DOM bars) or rect width attributes (SVG bars). */
function widths(container: HTMLElement): number[] {
  const out: number[] = [];
  container.querySelectorAll<HTMLElement>('[style*="width"]').forEach((e) => {
    const w = e.style.width;
    if (w.endsWith('%')) out.push(parseFloat(w));
  });
  if (out.length === 0) {
    container.querySelectorAll('rect').forEach((r) => {
      const w = parseFloat(r.getAttribute('width') ?? '');
      if (!Number.isNaN(w)) out.push(w);
    });
  }
  return out;
}

describe('BarChart', () => {
  it('has role img with a label naming rows and displays', () => {
    render(<BarChart spec={bars([0.5, 0.25])} />);
    const label = screen.getByRole('img').getAttribute('aria-label')!;
    for (const s of ['Row 0', 'D0', 'Row 1', 'D1']) expect(label).toContain(s);
  });

  it('bar widths are proportional to value', () => {
    const { container } = render(<BarChart spec={bars([0.5, 0.25])} />);
    const w = widths(container);
    const hasPct = w.some((x) => Math.abs(x - 50) < 0.01) && w.some((x) => Math.abs(x - 25) < 0.01);
    const big = w.find((x) => x > 0 && w.some((y) => Math.abs(y * 2 - x) < 0.01));
    expect(hasPct || big !== undefined).toBe(true);
  });

  it('clamps 1.5 to 100% and -0.2 to 0', () => {
    const { container } = render(<BarChart spec={bars([1.5, -0.2])} />);
    const w = widths(container);
    expect(w.some((x) => Math.abs(x - 100) < 0.01)).toBe(true);
    expect(w.every((x) => x >= 0)).toBe(true);
    const max = Math.max(...w);
    expect(w.every((x) => x <= max + 0.01)).toBe(true);
    // all inline-percent widths stay within 0..100
    container.querySelectorAll<HTMLElement>('[style*="width"]').forEach((e) => {
      if (e.style.width.endsWith('%')) expect(parseFloat(e.style.width)).toBeLessThanOrEqual(100);
    });
  });
});

describe('LineChart', () => {
  it('does not crash with a single point', () => {
    expect(() => render(<LineChart spec={line(1)} />)).not.toThrow();
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('renders a path for 11 points, without NaN', () => {
    const { container } = render(<LineChart spec={line(11)} />);
    const paths = Array.from(container.querySelectorAll('path'));
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p.getAttribute('d') ?? '').not.toMatch(/NaN/);
    expect(paths.some((p) => (p.getAttribute('d') ?? '').length > 10)).toBe(true);
  });

  it('aria-label describes the data in words', () => {
    render(<LineChart spec={line(11)} />);
    const label = screen.getByRole('img').getAttribute('aria-label')!;
    expect(label).toMatch(/trust/i);
    expect(label).toMatch(/11/);
  });

  it('percent yFormat shows "%" labels; number does not', () => {
    const a = render(<LineChart spec={line(5, 'percent')} />);
    expect(a.container.textContent).toContain('%');
    a.unmount();
    const b = render(<LineChart spec={line(5, 'number')} />);
    expect(b.container.textContent).not.toContain('%');
  });

  it('contains no emoji', () => {
    const { container } = render(<LineChart spec={line(5)} />);
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
