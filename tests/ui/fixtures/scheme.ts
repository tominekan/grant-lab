import { FUNDED_ID, POOL_ID, type Scheme } from '../../../src/sim/types';
import { line, reviewer } from '../../../src/sim/scheme';
import { newWorld, type WorldState } from '../../../src/sim/world';

export const BUDGET = 14_000;
export const YEAR = 3;

export function schemeWorld(over: Partial<WorldState> = {}): WorldState {
  return { ...newWorld(), year: YEAR, ...over };
}

/**
 * Two-stage scheme the editor tests are written against: pool -> General Scientists (Lottery, Some)
 * -> Relevant Experts (Best, Some) -> Funded (Best). Not the game's starting scheme, which is a
 * single block; this one exercises more of the board.
 */
export function defaultScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 'some'),
      line('r1', 'reviewed', 'r2', 'best', 'some'),
      line('r2', 'reviewed', FUNDED_ID, 'best'),
    ],
    grantSlots: 8,
  };
}

/** Valid scheme with no lines at all (saving it must fail validation). */
export function noLinesScheme(): Scheme {
  return { ...defaultScheme(), lines: [] };
}

/** Fan-out: r1 Reviewed sends its best few to r2 and everyone else to Funded. Pool feeds r1. */
export function fanOutScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 'some'),
      line('r1', 'reviewed', 'r2', 'best', 'few'),
      line('r1', 'reviewed', FUNDED_ID, 'everyone'),
      line('r2', 'reviewed', FUNDED_ID, 'best'),
    ],
    grantSlots: 8,
  };
}

/** r1 sends on only what it turned down: Reviewed is unattached, so it carries a warning. */
export function warningScheme(): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists', 1)],
    lines: [line(POOL_ID, 'out', 'r1', 'lottery', 'some'), line('r1', 'turnedDown', FUNDED_ID, 'best')],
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
      line(POOL_ID, 'out', 'r1', 'lottery', 'few'),
      line(POOL_ID, 'out', 'r2', 'lottery', 'few'),
      line('r1', 'reviewed', 'r3', 'best', 'few'),
      line('r2', 'reviewed', 'r4', 'best', 'few'),
      line('r3', 'reviewed', 'r5', 'best', 'few'),
      line('r4', 'reviewed', 'r6', 'best', 'few'),
      line('r5', 'reviewed', 'r7', 'best', 'few'),
      line('r6', 'reviewed', 'r7', 'best', 'few'),
      line('r7', 'reviewed', 'r8', 'best', 'few'),
      line('r8', 'reviewed', 'r9', 'best', 'few'),
      line('r8', 'reviewed', 'r10', 'best', 'few'),
      line('r9', 'reviewed', FUNDED_ID, 'best'),
      line('r10', 'reviewed', FUNDED_ID, 'best'),
    ],
    grantSlots: 8,
  };
}

/** Default scheme plus a Try-again line (Turned down -> pool, everyone). */
export function resubmitScheme(): Scheme {
  const s = defaultScheme();
  return {
    ...s,
    lines: [...s.lines, line('r2', 'turnedDown', POOL_ID, 'tryAgain')],
  };
}
