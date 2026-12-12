import { describe, expect, it } from 'vitest';
import { proposalTitle } from '../../src/content/proposals';
import { STORY_SCENARIOS } from '../../src/content/scenarios';
import { yearReviewView } from '../../src/game/selectors';
import type { GameState } from '../../src/game/state';
import { reviewYear } from '../../src/game/yearReview';
import { schemeConfig } from '../../src/sim/config';
import { generateProposals } from '../../src/sim/proposals';
import { makeRng } from '../../src/sim/rng';
import { DEFAULT_SCHEME, line, reviewer } from '../../src/sim/scheme';
import { runYear } from '../../src/sim/simulate';
import { FUNDED_ID, POOL_ID, type Scheme } from '../../src/sim/types';
import { startGame, step } from './playHelpers';

const yearOf = (scheme: Scheme, seed = 4) => {
  const rng = makeRng(seed);
  return runYear(scheme, generateProposals(rng), rng);
};
const expertsThen = (...out: Scheme['lines']): Scheme => ({
  reviewers: [reviewer('r1', 'relevantExperts')],
  lines: [line(POOL_ID, 'out', 'r1', 'lottery', 'some'), ...out],
  grantSlots: 8,
});
/** Experts read a random 50 and their best 8 are funded, so 150 are never read. */
const SKIM = expertsThen(line('r1', 'passed', FUNDED_ID, 'best'));
const count = (scheme: Scheme, fate: string) => [...yearOf(scheme).fates.values()].filter((f) => f === fate).length;

describe('what became of each proposal', () => {
  it('gives every applicant exactly one fate', () => {
    const r = yearOf(SKIM);
    expect(r.fates.size).toBe(200);
    expect(count(SKIM, 'funded')).toBe(8);
    expect(count(SKIM, 'unread')).toBe(150);
    expect(count(SKIM, 'belowBar') + count(SKIM, 'notPicked')).toBe(42);
  });

  it('counts proposals that reached Funded with no grant left', () => {
    const s = expertsThen(line('r1', 'passed', FUNDED_ID, 'everyone'));
    const r = yearOf(s);
    const passed = r.pool.filter((p) => p.panelScore !== undefined && p.panelScore >= 0.6).length;
    expect(passed).toBeGreaterThan(8);
    expect(r.overCapacity).toBe(passed - 8);
    expect(count(s, 'overCapacity')).toBe(passed - 8);
    expect(count(s, 'belowBar')).toBe(50 - passed);
  });

  it('records how many proposals each line carried', () => {
    const r = yearOf(SKIM);
    const [poolLine, fundedLine] = SKIM.lines;
    expect(r.flow[poolLine!.id]!.total).toBe(50);
    expect(r.flow[fundedLine!.id]).toEqual({ total: 8, elite: r.funded.filter((p) => p.elite).length });
  });
});

describe('reviewYear', () => {
  const result = yearOf(SKIM);
  const r = reviewYear(result);

  it('adds up: funded and missed excellent proposals are all of them', () => {
    const excellent = result.pool.filter((p) => p.trueQuality >= schemeConfig.review.excellent);
    expect(r.excellentApplied).toBe(excellent.length);
    expect(r.excellentFunded + r.missed).toBe(r.excellentApplied);
    expect(Object.values(r.missedBy).reduce((a, b) => a + b, 0)).toBe(r.missed);
    expect(r.read).toBe(50);
    expect(r.applied).toBe(200);
  });

  it('lists the best missed proposals first, and never a funded one', () => {
    const worth = r.topMissed.map((p) => p.trueQuality);
    expect(worth).toEqual([...worth].sort((a, b) => b - a));
    expect(worth.length).toBeLessThanOrEqual(schemeConfig.review.topMissed);
    const funded = new Set(r.funded.map((p) => p.id));
    expect(r.topMissed.some((p) => funded.has(p.id))).toBe(false);
  });
});

describe('proposalTitle', () => {
  it('is stable for the same proposal', () => {
    expect(proposalTitle({ id: 7, novelty: 0.9 })).toBe(proposalTitle({ id: 7, novelty: 0.7 }));
  });

  it('never repeats in a game, even if the applicant pool were at its largest every year', () => {
    const { totalYears } = schemeConfig.game;
    const multipliers = STORY_SCENARIOS.flatMap((s) => s.effects.flat()).map((e) => (e.kind === 'applicants' ? e.nonElite : 1));
    const perYear = generateProposals(makeRng(1), { nonEliteMultiplier: Math.max(...multipliers) }).length;
    for (const novelty of [0.1, 0.9]) {
      const titles = Array.from({ length: perYear * totalYears }, (_, id) => proposalTitle({ id, novelty }).toLowerCase());
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
});

describe('yearReviewView', () => {
  const atReview = (): GameState => {
    let g = startGame(2);
    while (g.screen !== 'review') g = step(g);
    return g;
  };

  it('reports the funded, the missed and why', () => {
    const v = yearReviewView(atReview());
    expect(v.funded).toHaveLength(8);
    expect(v.funded.every((p) => p.reason === undefined)).toBe(true);
    expect(v.missed.length).toBeGreaterThan(0);
    expect(v.missed.every((p) => p.reason && p.worth === 'Excellent')).toBe(true);
    expect(v.title).toMatch(/^You funded \d+ of the \d+ excellent proposals\.$/);
    expect(v.gameOver).toBe(false);
    expect(v.stats.map((c) => c.label)).toEqual(['Quality', 'Diversity of ideas', 'Public trust', 'Budget']);
  });

  it('says why most of the excellent ones were missed', () => {
    const g = atReview();
    const lesson = (scheme: Scheme) =>
      yearReviewView({ ...g, lastYear: { ...g.lastYear!, review: reviewYear(yearOf(scheme)) } }).lesson;
    expect(lesson(SKIM)).toMatch(/your reviewers saw 50 of 200 applications/);
    // The starting scheme reads everyone, so that can never be the reason.
    expect(lesson(DEFAULT_SCHEME)).not.toMatch(/never read/);
    expect(count(DEFAULT_SCHEME, 'unread')).toBe(0);
  });

  it('copes with a year without any excellent proposal, and with none missed', () => {
    const g = atReview();
    const withReview = (over: object): GameState => ({
      ...g,
      lastYear: { ...g.lastYear!, review: { ...g.lastYear!.review, missed: 0, missedBy: {}, topMissed: [], ...over } },
    });
    expect(yearReviewView(withReview({ excellentApplied: 0, excellentFunded: 0 })).title).toMatch(/^No excellent/);
    expect(yearReviewView(withReview({ excellentApplied: 1, excellentFunded: 1 })).lesson).toMatch(/^Nothing excellent slipped/);
  });

  it('points at the results when earlier choices cost the last of the trust', () => {
    const hub = startGame(2);
    const g = step({ ...hub, publicTrust: 5, pending: [{ year: 1, kind: 'trust', delta: -6 }] });
    expect(g.screen).toBe('review');
    expect(yearReviewView(g).gameOver).toBe(true);
    expect(step(g)).toMatchObject({ screen: 'results', ended: 'lost' });
  });
});
