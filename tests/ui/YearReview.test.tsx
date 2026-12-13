// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flowDuration } from '../../src/components/flowTiming';
import { yearReviewView } from '../../src/game/selectors';
import type { YearReviewView } from '../../src/game/views';
import { YearReview } from '../../src/screens/YearReview';
import { line, reviewer } from '../../src/sim/scheme';
import { FUNDED_ID, POOL_ID, type Scheme } from '../../src/sim/types';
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

  it('marks each proposal with a dot for its school, and says which to screen readers', async () => {
    const [first] = view().funded;
    const funded = [
      { ...first!, id: 1, title: 'From a big name', elite: true, bold: false },
      { ...first!, id: 2, title: 'From elsewhere', elite: false, bold: true },
    ];
    setup(view({ funded, missed: [] }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    const [big, other] = screen.getAllByRole('listitem');
    expect(big!.querySelector('.school-dot')).toHaveClass('school-dot--elite');
    expect(other!.querySelector('.school-dot')).not.toHaveClass('school-dot--elite');
    expect(big).toHaveTextContent('From a big name, From the five elite schools');
    expect(other).toHaveTextContent('From elsewhere, From everywhere else');
    expect(other).toHaveTextContent('Bold idea');
    // Nothing to say about the first one, so it has no second line.
    expect(big!.querySelector('.proposals__note')).toBeNull();
  });

  it('skips the animation for people who prefer reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { v } = setup();
    expect(screen.getByRole('heading', { name: v.title })).toBeInTheDocument();
    expect(document.querySelector('.flow__dot')).toBeNull();
  });

  it('handles a year with nobody funded and nobody missed', async () => {
    setup(view({ funded: [], missed: [], moreMissed: 0, gameOver: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByText(/No proposal reached Funded/)).toBeInTheDocument();
    expect(screen.getByText(/None this year/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See results' })).toBeInTheDocument();
  });

  it('never animates longer than about seven seconds, however long the scheme', () => {
    const { scheme } = view();
    const long = { ...scheme, reviewers: Array.from({ length: 8 }, (_, i) => ({ ...scheme.reviewers[0]!, id: `r${i}`, column: i + 1 })) };
    expect(flowDuration(long)).toBeLessThan(7000);
  });
});

describe('the diagram', () => {
  const twoLinesAndASkip: Scheme = {
    reviewers: [reviewer('r1', 'generalPopulation', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'everyone'),
      line('r1', 'passed', 'r2', 'best', 'few'),
      line('r1', 'turnedDown', FUNDED_ID, 'lottery'),
      line('r2', 'passed', FUNDED_ID, 'best'),
      line('r2', 'turnedDown', FUNDED_ID, 'lottery'),
    ],
    grantSlots: 8,
  };
  const size = () => document.querySelector('.flow svg')!.getAttribute('viewBox')!.split(' ').slice(2).map(Number) as [number, number];
  const phone = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') }));

  it('runs left to right on a wide screen, and top to bottom on a phone', () => {
    const wide = render(<YearReview view={view()} onNext={vi.fn()} />);
    expect(size()[0]).toBeGreaterThan(size()[1]);
    wide.unmount();
    phone();
    setup();
    expect(size()[1]).toBeGreaterThan(size()[0]);
    // Narrow enough to show at full size, so the text stays readable.
    expect(size()[0]).toBeLessThan(340);
  });

  it.each([['wide', () => {}], ['phone', phone]])('%s: no two lines or counts cover each other', (_name, screenSize) => {
    screenSize();
    setup(view({ scheme: twoLinesAndASkip, flow: {} }));
    const paths = [...document.querySelectorAll('.flow__line')].map((p) => p.getAttribute('d'));
    const counts = [...document.querySelectorAll('.flow__count')].map((t) => `${t.getAttribute('x')},${t.getAttribute('y')}`);
    expect(paths).toHaveLength(5);
    expect(new Set(paths).size).toBe(5);
    expect(new Set(counts).size).toBe(5);
  });
});
