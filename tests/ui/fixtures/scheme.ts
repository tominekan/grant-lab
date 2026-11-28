import { FUNDED_ID, POOL_ID, type Scheme } from '../../../src/sim/types';
import { line, reviewer } from '../../../src/sim/scheme';
import { newWorld, type WorldState } from '../../../src/sim/world';

export const BUDGET = 14_000;
export const YEAR = 3;

export function schemeWorld(over: Partial<WorldState> = {}): WorldState {
  return { ...newWorld(), year: YEAR, ...over };
}

/**
 * Two-stage scheme the editor tests are written against: pool -> General Scientists (random 60)
 * -> Relevant Experts (top 25) -> Funded (top 8). Not the game's starting scheme, which is a
 * single block; this one exercises more of the board.
 */
export function defaultScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'random', 60),
      line('r1', 'all', 'r2', 'top', 25),
      line('r2', 'all', FUNDED_ID, 'top', 8),
    ],
    grantSlots: 8,
  };
}

/** Valid scheme with no lines at all (saving it must fail validation). */
export function noLinesScheme(): Scheme {
  return { ...defaultScheme(), lines: [] };
}

/** Fan-out: r1 Accepted sends to r2 first (top 5), then everything else accepted to Funded. Pool feeds r1. */
export function fanOutScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'random', 60),
      line('r1', 'accepted', 'r2', 'top', 5, 1),
      line('r1', 'accepted', FUNDED_ID, 'passAll', 0, 2),
      line('r2', 'all', FUNDED_ID, 'top', 8),
    ],
    grantSlots: 8,
  };
}

/** r1 has only an Accepted line: Needs Review is unattached, so it carries a warning. */
export function warningScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1)],
    lines: [line(POOL_ID, 'out', 'r1', 'random', 60), line('r1', 'accepted', FUNDED_ID, 'top', 8)],
    grantSlots: 8,
  };
}

/** 10 blocks across 6 columns, valid (pool -> ... -> Funded). */
export function wideScheme(): Scheme {
  const types = ['generalScientists', 'relevantExperts'] as const;
  const cols = [1, 1, 2, 2, 3, 3, 4, 5, 6, 6];
  const reviewers = cols.map((c, i) => reviewer(`r${i + 1}`, types[i % 2]!, c));
  return {
    reviewers,
    lines: [
      line(POOL_ID, 'out', 'r1', 'random', 30, 1),
      line(POOL_ID, 'out', 'r2', 'random', 30, 2),
      line('r1', 'all', 'r3', 'top', 10),
      line('r2', 'all', 'r4', 'top', 10),
      line('r3', 'all', 'r5', 'top', 8),
      line('r4', 'all', 'r6', 'top', 8),
      line('r5', 'all', 'r7', 'top', 6),
      line('r6', 'all', 'r7', 'top', 6),
      line('r7', 'all', 'r8', 'top', 8),
      line('r8', 'all', 'r9', 'top', 4, 1),
      line('r8', 'all', 'r10', 'top', 4, 2),
      line('r9', 'all', FUNDED_ID, 'top', 4),
      line('r10', 'all', FUNDED_ID, 'top', 4),
    ],
    grantSlots: 8,
  };
}

/** Default scheme but with the r1 -> r2 line set to Top k with the given k, and slots set. */
export function withLineK(k: number, slots = 8): Scheme {
  const s = defaultScheme();
  return { ...s, grantSlots: slots, lines: s.lines.map((l) => (l.from === 'r1' && l.to === 'r2' ? { ...l, k } : l)) };
}

/** Default scheme plus a Resubmit line (Needs Review -> pool, pass all). */
export function resubmitScheme(): Scheme {
  const s = defaultScheme();
  return {
    ...s,
    lines: [...s.lines, line('r2', 'needsReview', POOL_ID, 'resubmit', 0, 1, { take: 'all' })],
  };
}
