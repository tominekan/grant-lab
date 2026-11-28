import { schemeConfig } from '../sim/config';
import type { YearRecord } from '../sim/world';
import type { Mission } from './state';

export interface GradeInput {
  history: YearRecord[];
  trustHistory: number[];
  ended: 'won' | 'lost';
}

export interface Grade {
  /** 0–100 */
  score: number;
  letter: string;
  rank: string;
}

const G = schemeConfig.grade;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const rise = (value: number, worst: number, best: number) => clamp01((value - worst) / (best - worst));

/** How well the run did on each thing a mission can weigh, each 0–1. */
export function runScores(run: Pick<GradeInput, 'history' | 'trustHistory'>) {
  return {
    speed: rise(mean(run.history.map((r) => r.weeks)), G.worstWeeks, G.bestWeeks),
    cost: rise(mean(run.history.map((r) => r.cost)), G.worstCost, G.bestCost),
    quality: clamp01((mean(run.history.map((r) => r.quality)) - 1) / 9),
    diversity: clamp01((mean(run.history.map((r) => r.diversity)) - 1) / 9),
    trust: clamp01(mean(run.trustHistory) / 100),
  };
}

export function gradeRun(run: GradeInput, mission: Mission): Grade {
  const scores = runScores(run);
  const weights = schemeConfig.missions[mission].weights;
  let total = 0;
  let sum = 0;
  for (const key of Object.keys(weights) as (keyof typeof weights)[]) {
    total += weights[key] * scores[key];
    sum += weights[key];
  }
  let score = (100 * total) / sum;
  if (run.ended === 'lost') score = Math.min(score, G.lostMaxScore);
  score = Math.round(score * 10) / 10;
  const letter = G.letters.find(([min]) => score >= min)?.[1] ?? 'F';
  const rank = run.ended === 'lost' ? G.lostRank : (G.ranks.find(([min]) => score >= min)?.[1] ?? G.ranks[G.ranks.length - 1][1]);
  return { score, letter, rank };
}
