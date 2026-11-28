import { schemeConfig } from './config';
import { gaussian, type Rng } from './rng';
import type { Proposal } from './types';

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export interface FreshPoolOptions {
  applicantMultiplier?: number;
  nonEliteMultiplier?: number;
  /** First id to hand out, so ids stay unique across years. */
  startId?: number;
}

/** Generate this year's fresh applications. */
export function generateProposals(rng: Rng, opts: FreshPoolOptions = {}): Proposal[] {
  const { basePerYear, qualityMean, qualitySD, eliteShare } = schemeConfig.proposals;
  const total = basePerYear * (opts.applicantMultiplier ?? 1);
  const eliteCount = Math.round(total * eliteShare);
  const nonEliteCount = Math.round(total * (1 - eliteShare) * (opts.nonEliteMultiplier ?? 1));
  let id = opts.startId ?? 0;

  const make = (elite: boolean): Proposal => ({
    id: id++,
    trueQuality: clamp01(gaussian(rng, qualityMean, qualitySD)),
    novelty: rng(),
    elite,
    scores: [],
    resubmissions: 0,
    yearsWaiting: 0,
  });

  const out: Proposal[] = [];
  for (let i = 0; i < eliteCount; i++) out.push(make(true));
  for (let i = 0; i < nonEliteCount; i++) out.push(make(false));
  // Shuffle so pool order carries no information.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
