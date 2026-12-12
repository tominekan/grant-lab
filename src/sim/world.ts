import { generateProposals } from './proposals';
import type { Rng } from './rng';
import { runYear, type YearResult } from './simulate';
import type { Scheme } from './types';

/** A modifier that applies from `fromYear` to `untilYear`, inclusive. */
export interface TimedValue {
  value: number;
  fromYear: number;
  untilYear: number;
}

export interface YearRecord {
  year: number;
  poolSize: number;
  poolNonEliteShare: number;
  funded: number;
  cost: number;
  weeks: number;
  quality: number;
  diversity: number;
  /** Share of this year's funded proposals from the elite schools (0 if none funded). */
  fundedEliteShare: number;
}

/** Everything the simulation carries from one year to the next. */
export interface WorldState {
  year: number;
  nextId: number;
  /** More (or fewer) applicants from outside the elite schools for a few years. */
  nonEliteMultiplier: TimedValue | null;
  history: YearRecord[];
}

export function newWorld(): WorldState {
  return { year: 1, nextId: 0, nonEliteMultiplier: null, history: [] };
}

const active = (t: TimedValue | null, year: number) =>
  t && year >= t.fromYear && year <= t.untilYear ? t.value : undefined;

/** Play one full year: new applications arrive and go through the scheme. */
export function playYear(
  world: WorldState,
  scheme: Scheme,
  rng: Rng,
  budget?: number,
): { world: WorldState; result: YearResult } {
  const pool = generateProposals(rng, {
    nonEliteMultiplier: active(world.nonEliteMultiplier, world.year) ?? 1,
    startId: world.nextId,
  });
  const result = runYear(scheme, pool, rng, { budget });
  const record: YearRecord = {
    year: world.year,
    poolSize: result.poolSize,
    poolNonEliteShare: result.poolNonEliteShare,
    funded: result.funded.length,
    cost: result.cost,
    weeks: result.weeks,
    quality: result.quality,
    diversity: result.diversity,
    fundedEliteShare: result.funded.length
      ? result.funded.filter((p) => p.elite).length / result.funded.length
      : 0,
  };
  return {
    result,
    world: {
      ...world,
      year: world.year + 1,
      nextId: world.nextId + pool.length,
      history: [...world.history, record],
    },
  };
}
