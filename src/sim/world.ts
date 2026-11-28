import { schemeConfig } from './config';
import { generateProposals } from './proposals';
import type { Rng } from './rng';
import { runYear, type YearResult } from './simulate';
import type { Proposal, Scheme } from './types';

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
  droppedElite: number;
  droppedNonElite: number;
  backlogAfter: number;
  funded: number;
  resubmitFunded: number;
  starResubmitFunded: boolean;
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
  backlog: Proposal[];
  applicantMultiplier: number;
  nonEliteMultiplier: TimedValue | null;
  nonEliteDropOut: TimedValue | null;
  capExemptYear: number | null;
  droppedOut: { elite: number; nonElite: number };
  resubmitSuccesses: number;
  autoRejected: number;
  history: YearRecord[];
}

export function newWorld(): WorldState {
  return {
    year: 1,
    nextId: 0,
    backlog: [],
    applicantMultiplier: 1,
    nonEliteMultiplier: null,
    nonEliteDropOut: null,
    capExemptYear: null,
    droppedOut: { elite: 0, nonElite: 0 },
    resubmitSuccesses: 0,
    autoRejected: 0,
    history: [],
  };
}

const active = (t: TimedValue | null, year: number) =>
  t && year >= t.fromYear && year <= t.untilYear ? t.value : undefined;

export function backlogStats(world: WorldState) {
  const waits = world.backlog.map((p) => p.yearsWaiting);
  return {
    backlog: world.backlog.length,
    avgWait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0,
    longestWait: waits.length ? Math.max(...waits) : 0,
  };
}

/**
 * Start-of-year limbo step: waiting proposals improve, some drop out, and the rest
 * join this year's fresh applications.
 */
export function buildYearPool(world: WorldState, rng: Rng) {
  const { improvement, dropOutElite, dropOutNonElite } = schemeConfig.limbo;
  const nonEliteDrop = active(world.nonEliteDropOut, world.year) ?? dropOutNonElite;
  let droppedElite = 0;
  let droppedNonElite = 0;
  const returning: Proposal[] = [];
  for (const p of world.backlog) {
    if (rng() < (p.elite ? dropOutElite : nonEliteDrop)) {
      if (p.elite) droppedElite++;
      else droppedNonElite++;
      continue;
    }
    returning.push({ ...p, trueQuality: Math.min(1, p.trueQuality + improvement) });
  }
  const fresh = generateProposals(rng, {
    applicantMultiplier: world.applicantMultiplier,
    nonEliteMultiplier: active(world.nonEliteMultiplier, world.year) ?? 1,
    startId: world.nextId,
  });
  return { pool: [...fresh, ...returning], nextId: world.nextId + fresh.length, droppedElite, droppedNonElite };
}

/** Play one full year: limbo step, review, then carry the new backlog forward. */
export function playYear(
  world: WorldState,
  scheme: Scheme,
  rng: Rng,
  budget?: number,
): { world: WorldState; result: YearResult } {
  const { pool, nextId, droppedElite, droppedNonElite } = buildYearPool(world, rng);
  const result = runYear(scheme, pool, rng, { budget, capExempt: world.capExemptYear === world.year });
  const record: YearRecord = {
    year: world.year,
    poolSize: result.poolSize,
    poolNonEliteShare: result.poolNonEliteShare,
    droppedElite,
    droppedNonElite,
    backlogAfter: result.resubmitted.length,
    funded: result.funded.length,
    resubmitFunded: result.resubmitFunded,
    starResubmitFunded: result.starResubmitFunded,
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
      nextId,
      backlog: result.resubmitted,
      droppedOut: {
        elite: world.droppedOut.elite + droppedElite,
        nonElite: world.droppedOut.nonElite + droppedNonElite,
      },
      resubmitSuccesses: world.resubmitSuccesses + result.resubmitFunded,
      autoRejected: world.autoRejected + result.autoRejected,
      history: [...world.history, record],
    },
  };
}
