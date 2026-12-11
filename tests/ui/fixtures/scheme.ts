import { FUNDED_ID, POOL_ID, type Scheme } from '../../../src/sim/types';
import { line, reviewer } from '../../../src/sim/scheme';
import { newWorld, type WorldState } from '../../../src/sim/world';

export const BUDGET = 14_000;
export const YEAR = 3;

export function schemeWorld(over: Partial<WorldState> = {}): WorldState {
  return { ...newWorld(), year: YEAR, ...over };
}

/**
 * Two-stage scheme the editor tests are written against: pool -> General Scientists (lottery 60)
 * -> Relevant Experts (best 25) -> Funded (best 8). Not the game's starting scheme, which is a
 * single block; this one exercises more of the board.
 */
export function defaultScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 60),
      line('r1', 'reviewed', 'r2', 'best', 25),
      line('r2', 'reviewed', FUNDED_ID, 'best', 8),
    ],
    grantSlots: 8,
  };
}

/** Valid scheme with no lines at all (saving it must fail validation). */
export function noLinesScheme(): Scheme {
  return { ...defaultScheme(), lines: [] };
}

/** Fan-out: r1 Reviewed sends its best 5 to r2 and everyone else to Funded. Pool feeds r1. */
export function fanOutScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 60),
      line('r1', 'reviewed', 'r2', 'best', 5),
      line('r1', 'reviewed', FUNDED_ID, 'everyone'),
      line('r2', 'reviewed', FUNDED_ID, 'best', 8),
    ],
    grantSlots: 8,
  };
}

/** r1 sends on only what it turned down: Reviewed is unattached, so it carries a warning. */
export function warningScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1)],
    lines: [line(POOL_ID, 'out', 'r1', 'lottery', 60), line('r1', 'turnedDown', FUNDED_ID, 'best', 8)],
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
      line(POOL_ID, 'out', 'r1', 'lottery', 30),
      line(POOL_ID, 'out', 'r2', 'lottery', 30),
      line('r1', 'reviewed', 'r3', 'best', 10),
      line('r2', 'reviewed', 'r4', 'best', 10),
      line('r3', 'reviewed', 'r5', 'best', 8),
      line('r4', 'reviewed', 'r6', 'best', 8),
      line('r5', 'reviewed', 'r7', 'best', 6),
      line('r6', 'reviewed', 'r7', 'best', 6),
      line('r7', 'reviewed', 'r8', 'best', 8),
      line('r8', 'reviewed', 'r9', 'best', 4),
      line('r8', 'reviewed', 'r10', 'best', 4),
      line('r9', 'reviewed', FUNDED_ID, 'best', 4),
      line('r10', 'reviewed', FUNDED_ID, 'best', 4),
    ],
    grantSlots: 8,
  };
}

/** Default scheme but with the r1 -> r2 line given this k, and slots set. */
export function withLineK(k: number, slots = 8): Scheme {
  const s = defaultScheme();
  return { ...s, grantSlots: slots, lines: s.lines.map((l) => (l.from === 'r1' && l.to === 'r2' ? { ...l, k } : l)) };
}

/** Default scheme plus a Try-again line (Turned down -> pool, everyone). */
export function resubmitScheme(): Scheme {
  const s = defaultScheme();
  return {
    ...s,
    lines: [...s.lines, line('r2', 'turnedDown', POOL_ID, 'tryAgain', 0, { take: 'all' })],
  };
}
