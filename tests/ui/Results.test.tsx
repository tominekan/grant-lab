// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Results } from '../../src/screens/Results';
import { resultsView } from './fixtures/story';

function setup(over = {}) {
  const onPlayAgain = vi.fn();
  const view = resultsView(over);
  const utils = render(<Results view={view} onPlayAgain={onPlayAgain} />);
  return { onPlayAgain, view, ...utils };
}

const mainHeading = () => screen.getAllByRole('heading')[0].textContent ?? '';

describe('Results screen', () => {
  it('won and lost headlines differ; lost mentions the foundation closing', () => {
    const won = setup();
    const wonText = won.container.textContent ?? '';
    const wonHeading = mainHeading();
    won.unmount();
    const lost = setup({ outcome: 'lost', yearsPlayed: 6, trustSeries: [60, 50, 40, 30, 20, 10, 0] });
    const lostText = lost.container.textContent ?? '';
    expect(mainHeading()).not.toBe(wonHeading);
    expect(lostText).toMatch(/clos(ed|es|ing|ure)/i);
    expect(lostText).toMatch(/foundation/i);
    expect(wonText).not.toMatch(/foundation (has )?closed|closed its doors/i);
  });

  it('shows grade, rank and mission title', () => {
    const { view } = setup();
    expect(screen.getAllByText(view.grade).length).toBeGreaterThan(0);
    expect(screen.getByText(view.rank)).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(view.mission.title, 'i')).length).toBeGreaterThan(0);
  });

  it('trust chart is a line chart with yearsPlayed+1 points', () => {
    setup();
    const chart = screen
      .getAllByRole('img')
      .find((e) => /trust/i.test(e.getAttribute('aria-label') ?? ''));
    expect(chart).toBeDefined();
    expect(chart!.getAttribute('aria-label')).toMatch(/11/);
  });

  it('lists the other missions with their grades', () => {
    const { view } = setup();
    expect(view.otherMissions).toHaveLength(3);
    for (const o of view.otherMissions) {
      const el = screen.getByText(o.mission.title, { exact: false });
      expect(el).toBeInTheDocument();
      const row = el.closest('li, tr, div') as HTMLElement;
      expect(row.textContent).toContain(o.grade);
    }
  });

  it('lists the averages', () => {
    const { view } = setup();
    for (const a of view.averages) {
      const el = screen.getByText(a.label, { exact: false });
      expect((el.parentElement as HTMLElement).textContent).toContain(String(a.value));
    }
  });

  it('shows ideas found count, hides locked cards', () => {
    setup();
    expect(screen.getByText(/6 of 14/)).toBeInTheDocument();
    expect(screen.getByText('Found idea 1')).toBeInTheDocument();
    expect(screen.getAllByText(/not found yet/i)).toHaveLength(8);
    expect(screen.queryByText(/secret locked/i)).toBeNull();
  });

  it('Play again calls onPlayAgain', async () => {
    const user = userEvent.setup();
    const { onPlayAgain } = setup();
    await user.click(screen.getByRole('button', { name: /play again/i }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });

  it('never mentions trustworthiness; no emoji', () => {
    for (const outcome of ['won', 'lost'] as const) {
      const { container, unmount } = setup({ outcome });
      expect(container.textContent).not.toMatch(/trustworth/i);
      expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
      unmount();
    }
  });
});
