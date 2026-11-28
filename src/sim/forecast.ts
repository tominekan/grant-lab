import { schemeConfig } from './config';
import { makeRng } from './rng';
import { costDisplay, speedDisplay } from './simulate';
import type { Scheme } from './types';
import { validateScheme } from './validate';
import { playYear, type WorldState } from './world';

export interface ForecastSide {
  speed: number;
  cost: number;
  costDollars: number;
  quality: number;
  diversity: number;
  backlog: number;
  overCapacity: number;
  budgetLeft: number;
}

export type ForecastResult =
  | { ok: true; now: ForecastSide; after: ForecastSide; canAfford: boolean }
  | { ok: false; errors: string[] };

function average(world: WorldState, scheme: Scheme, budget: number): ForecastSide {
  const { runs, baseSeed } = schemeConfig.forecast;
  let cost = 0, weeks = 0, quality = 0, diversity = 0, backlog = 0, over = 0;
  for (let i = 0; i < runs; i++) {
    const { result } = playYear(world, scheme, makeRng(baseSeed + i), budget);
    cost += result.cost;
    weeks += result.weeks;
    quality += result.quality;
    diversity += result.diversity;
    backlog += result.resubmitted.length;
    over += result.overCapacity;
  }
  const costDollars = Math.round(cost / runs);
  return {
    speed: speedDisplay(weeks / runs),
    cost: costDisplay(costDollars, budget),
    costDollars,
    quality: Math.round((quality / runs) * 10) / 10,
    diversity: Math.round((diversity / runs) * 10) / 10,
    backlog: Math.round(backlog / runs),
    overCapacity: Math.round(over / runs),
    budgetLeft: budget - costDollars,
  };
}

/**
 * Save scheme → forecast dialog: validate, then run both schemes on the same seeds.
 * Saving should be blocked when `canAfford` is false.
 */
export function forecast(world: WorldState, current: Scheme, edited: Scheme, budget: number): ForecastResult {
  const v = validateScheme(edited);
  if (!v.ok) return { ok: false, errors: v.errors };
  const now = average(world, current, budget);
  const after = average(world, edited, budget);
  return { ok: true, now, after, canAfford: after.costDollars <= budget };
}
