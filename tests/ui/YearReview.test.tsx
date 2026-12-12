// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flowDuration } from '../../src/components/flowTiming';
import { yearReviewView } from '../../src/game/selectors';
import type { YearReviewView } from '../../src/game/views';
import { YearReview } from '../../src/screens/YearReview';
import { startGame, step } from '../game/playHelpers';

function view(over: Partial<YearReviewView> = {}): YearReviewView {
  let g = startGame(2);
  while (g.screen !== 'review') g = step(g);
  return { ...yearReviewView(g), ...over };
}
const setup = (v = view()) => {
  const onNext = vi.fn();
  render(<YearReview view={v} onNext={onNext} />);
  return { v, onNext };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('YearReview', () => {
  it('plays the year first, describing it for screen readers, then reveals the results', () => {
    vi.useFakeTimers();
    const { v } = setup();
    expect(screen.getByRole('img', { name: /200 applications\. General Population read 200\. Relevant Experts read 16\. 8 funded\./ })).toBeInTheDocument();
    expect(document.querySelectorAll('.flow__dot').length).toBeGreaterThan(8);
    expect(screen.queryByRole('heading', { name: v.title })).toBeNull();
    act(() => vi.advanceTimersByTime(flowDuration(v.scheme)));
    expect(screen.getByRole('heading', { name: v.title })).toBeInTheDocument();
    expect(document.querySelector('.flow__dot')).toBeNull();
  });

  it('Skip jumps to the reveal, then the same button moves on', async () => {
    const { v, onNext } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onNext).not.toHaveBeenCalled();
    for (const p of [...v.funded, ...v.missed]) expect(screen.getByText(p.title)).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(v.missed[0]!.reason!)).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('skips the animation for people who prefer reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { v } = setup();
    expect(screen.getByRole('heading', { name: v.title })).toBeInTheDocument();
    expect(document.querySelector('.flow__dot')).toBeNull();
  });

  it('handles a year with nobody funded and nobody missed', async () => {
    setup(view({ funded: [], missed: [], moreMissed: 0, lastYear: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByText(/No proposal reached Funded/)).toBeInTheDocument();
    expect(screen.getByText(/None of the excellent ones/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See results' })).toBeInTheDocument();
  });

  it('never animates longer than about seven seconds, however long the scheme', () => {
    const { scheme } = view();
    const long = { ...scheme, reviewers: Array.from({ length: 8 }, (_, i) => ({ ...scheme.reviewers[0]!, id: `r${i}`, column: i + 1 })) };
    expect(flowDuration(long)).toBeLessThan(7000);
  });
});
