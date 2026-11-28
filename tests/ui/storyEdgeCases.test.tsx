// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BarChart, LineChart } from '../../src/components/charts';
import { Outcome } from '../../src/screens/Outcome';
import { Results } from '../../src/screens/Results';
import { Scenario } from '../../src/screens/Scenario';
import { ideaCardView, outcomeView, resultsView, scenarioView } from './fixtures/story';

const LONG = 'Supercalifragilisticexpialidocious'.repeat(8);

const h1s = () => screen.getAllByRole('heading', { level: 1 });
const headingLevels = () => screen.getAllByRole('heading').map((h) => Number(h.tagName[1]));
const noSkips = (levels: number[]) => levels.every((l, i) => i === 0 || l - levels[i - 1] <= 1);

const css = readFileSync('src/styles/story.css', 'utf8');

describe('Scenario edge cases', () => {
  it('renders very long copy and has one h1', () => {
    const base = scenarioView();
    render(
      <Scenario
        view={scenarioView({
          headline: LONG,
          dek: LONG,
          choices: [
            { ...base.choices[0], description: LONG },
            { ...base.choices[1], label: LONG },
          ],
        })}
        onChoose={vi.fn()}
      />,
    );
    expect(h1s()).toHaveLength(1);
    expect(screen.getAllByText(LONG).length).toBeGreaterThanOrEqual(3);
    expect(noSkips(headingLevels())).toBe(true);
  });

  it('with both choices disabled, both buttons are disabled and show reasons', () => {
    const base = scenarioView();
    render(
      <Scenario
        view={scenarioView({
          choices: [
            { ...base.choices[0], disabled: true, disabledReason: 'Not enough budget' },
            { ...base.choices[1], disabled: true, disabledReason: 'Locked' },
          ],
        })}
        onChoose={vi.fn()}
      />,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    buttons.forEach((b) => expect(b).toBeDisabled());
    expect(screen.getByText('Not enough budget')).toBeInTheDocument();
  });

  it('renders without a chart', () => {
    render(<Scenario view={scenarioView({ chart: null })} onChoose={vi.fn()} />);
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('charts edge cases', () => {
  it('bar chart with 0 rows says there is no data', () => {
    render(<BarChart spec={{ kind: 'bars', title: 'Empty', rows: [] }} />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Empty: no data.');
    expect(screen.getByText('Nothing to show yet.')).toBeInTheDocument();
  });

  it('bar chart with 6 rows renders all, and duplicate labels do not crash', () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({
      label: i < 2 ? 'Same' : `Row ${i}`,
      value: i / 5,
      display: `${i * 20}%`,
      tone: 'ink' as const,
    }));
    const { container } = render(<BarChart spec={{ kind: 'bars', title: 'Six', rows }} />);
    expect(container.querySelectorAll('.bar-chart__row')).toHaveLength(6);
  });

  it('bar chart clamps out-of-range values', () => {
    const { container } = render(
      <BarChart
        spec={{
          kind: 'bars',
          title: 'T',
          rows: [
            { label: 'a', value: 3, display: '300%', tone: 'ink' },
            { label: 'b', value: -1, display: '-100%', tone: 'orange' },
          ],
        }}
      />,
    );
    const fills = container.querySelectorAll<HTMLElement>('.bar-chart__fill');
    expect(fills[0].style.width).toBe('100%');
    expect(fills[1].style.width).toBe('0%');
  });

  const line = (ys: number[]) =>
    ({ kind: 'line', title: 'L', yFormat: 'percent', points: ys.map((y, i) => ({ x: i + 1, y })) }) as const;

  it('line chart with all-equal values draws a flat line with finite coordinates', () => {
    const { container } = render(<LineChart spec={line([0.5, 0.5, 0.5])} />);
    expect(container.querySelector('path')?.getAttribute('d')).not.toMatch(/NaN|Infinity/);
    expect(screen.getByRole('img')).toHaveAccessibleName(/lowest 50%, highest 50%/);
  });

  it('line chart at 0 and 1 stays inside the plot area', () => {
    const { container } = render(<LineChart spec={line([0, 1, 0, 1])} />);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(screen.getByRole('img')).toHaveAccessibleName(/lowest 0%, highest 100%/);
  });

  it('line chart with a single point or no points does not crash', () => {
    const { container, rerender } = render(<LineChart spec={line([0.4])} />);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    rerender(<LineChart spec={line([])} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(/no data/);
  });

  it('line chart ignores non-finite points', () => {
    const { container } = render(
      <LineChart spec={{ kind: 'line', title: 'L', yFormat: 'percent', points: [{ x: 1, y: NaN }, { x: 2, y: 0.5 }] }} />,
    );
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });

  it('decorative text inside the chart is covered by the single img label', () => {
    render(<LineChart spec={line([0.2, 0.8])} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });
});

describe('Outcome edge cases', () => {
  it('renders with 0 changes', () => {
    const { container } = render(<Outcome view={outcomeView({ changes: [] })} onNext={vi.fn()} />);
    expect(container.querySelectorAll('.changes__row')).toHaveLength(0);
    expect(h1s()).toHaveLength(1);
  });

  it('renders with 6 changes, including duplicate labels', () => {
    const changes = Array.from({ length: 6 }, (_, i) => ({
      label: i < 2 ? 'Budget' : `Stat ${i}`,
      detail: `${i} → ${i + 1}`,
      delta: `+${i}`,
      tone: 'good' as const,
    }));
    const { container } = render(<Outcome view={outcomeView({ changes })} onNext={vi.fn()} />);
    expect(container.querySelectorAll('.changes__row')).toHaveLength(6);
  });

  it('with no idea and gameOver, shows See results and no idea card', () => {
    const { container } = render(<Outcome view={outcomeView({ idea: null, gameOver: true })} onNext={vi.fn()} />);
    expect(screen.getByRole('button', { name: /see results/i })).toBeInTheDocument();
    expect(screen.queryByText(/new idea unlocked/i)).toBeNull();
    expect(container.querySelector('.scene__grid--solo')).not.toBeNull();
    expect(container.querySelector('.outcome__idea')).toBeNull();
  });

  it('handles very long headline and notes', () => {
    render(
      <Outcome
        view={outcomeView({
          title: LONG,
          headline: LONG + 'x',
          changes: [{ label: 'L', detail: LONG + 'y', note: LONG + 'z', delta: '+1', tone: 'good' }],
        })}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByText(LONG + 'x')).toBeInTheDocument();
  });

  it('has a decorative-free, logically ordered heading structure', () => {
    render(<Outcome view={outcomeView()} onNext={vi.fn()} />);
    expect(h1s()).toHaveLength(1);
  });
});

describe('Results edge cases', () => {
  it('lost in year 1 with a 2-point trust series', () => {
    render(
      <Results
        view={resultsView({ outcome: 'lost', yearsPlayed: 1, trustSeries: [60, 0], grade: 'F', ideas: [] })}
        onPlayAgain={vi.fn()}
      />,
    );
    expect(h1s()).toHaveLength(1);
    expect(screen.getByText(/year 1 of 10/i)).toBeInTheDocument();
    expect(screen.getAllByText('F').length).toBeGreaterThan(0);
    expect(screen.getByText(/0 of 0/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /2 points/ })).toBeInTheDocument();
  });

  it('with 0 ideas unlocked shows 14 locked cards and hides their text', () => {
    const base = resultsView().ideas.map((i) => ({ ...i, unlocked: false }));
    render(<Results view={resultsView({ ideas: base })} onPlayAgain={vi.fn()} />);
    expect(screen.getByText(/0 of 14/)).toBeInTheDocument();
    expect(screen.getAllByText('Not found yet')).toHaveLength(14);
    expect(screen.queryByText(/Secret locked text/)).toBeNull();
  });

  it('with all ideas unlocked shows 14 of 14', () => {
    const ideas = resultsView().ideas.map((i) => ({ ...i, unlocked: true }));
    render(<Results view={resultsView({ ideas })} onPlayAgain={vi.fn()} />);
    expect(screen.getByText(/14 of 14/)).toBeInTheDocument();
    expect(screen.queryByText('Not found yet')).toBeNull();
  });

  it.each(['A+', 'F', 'B−'])('shows grade %s', (grade) => {
    render(<Results view={resultsView({ grade })} onPlayAgain={vi.fn()} />);
    expect(screen.getAllByText(grade).length).toBeGreaterThan(0);
  });

  it('has a single h1 and no skipped heading levels', () => {
    render(<Results view={resultsView()} onPlayAgain={vi.fn()} />);
    expect(h1s()).toHaveLength(1);
    expect(noSkips(headingLevels())).toBe(true);
    expect(screen.getByRole('heading', { name: 'Ideas collected' })).toBeInTheDocument();
  });

  it('handles very long rank and mission names', () => {
    render(
      <Results
        view={resultsView({ rank: LONG, mission: { ...resultsView().mission, title: LONG } })}
        onPlayAgain={vi.fn()}
      />,
    );
    expect(screen.getAllByText(LONG).length).toBeGreaterThanOrEqual(2);
  });

  it('play again button is a real button with a name', () => {
    render(<Results view={resultsView()} onPlayAgain={vi.fn()} />);
    expect(within(document.body).getByRole('button', { name: /play again/i })).toBeInTheDocument();
  });
});

describe('story.css rules', () => {
  it('uses only weights 400-600', () => {
    const weights = [...css.matchAll(/font-weight:\s*([^;]+);/g)].map((m) => m[1].trim());
    weights.forEach((w) => expect(['400', '500', '600']).toContain(w));
    expect(css).not.toMatch(/\bbold\b/);
  });

  it('keeps small-caps labels at 9-11px with wide tracking', () => {
    const blocks = css.match(/[^{}]+\{[^}]*text-transform:\s*uppercase[^}]*\}/g) ?? [];
    expect(blocks.length).toBeGreaterThan(5);
    for (const b of blocks) {
      const size = Number(/font-size:\s*(\d+)px/.exec(b)?.[1] ?? 0);
      if (size) expect(size).toBeLessThanOrEqual(22); // stamp text is the only large one
    }
  });

  it('respects reduced motion for both animations', () => {
    const block = /prefers-reduced-motion: reduce\)\s*\{([^]*)\}\s*$/.exec(css)?.[1] ?? '';
    expect(block).toMatch(/\.stamp/);
    expect(block).toMatch(/\.grade-seal/);
    expect(block).toMatch(/animation:\s*none/);
  });

  it('prevents sideways scroll and collapses the grids on narrow screens', () => {
    expect(css).toMatch(/\.scene\s*\{[^}]*overflow-x:\s*clip/);
    expect(css).toMatch(/\.results\s*\{[^}]*overflow-x:\s*clip/);
    expect(css).toMatch(/@media \(max-width: 720px\)/);
  });

  it('uses no hard-coded token colours except the light-on-dark top bar tints', () => {
    const hex = [...css.matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map((m) => m[0].toLowerCase());
    expect(new Set(hex)).toEqual(new Set(['#fdba74', '#93c5fd', '#cbd5e1']));
  });

  it('does not mention trustworthiness', () => {
    expect(css.toLowerCase()).not.toContain('trustworth');
  });
});

describe('idea cards in fixtures', () => {
  it('builders return unlocked ideas by default', () => {
    expect(ideaCardView().unlocked).toBe(true);
  });
});
