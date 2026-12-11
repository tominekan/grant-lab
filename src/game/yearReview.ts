/** What the year-in-review screen needs to know about the year that just ran. Pure TypeScript. */
import { schemeConfig } from '../sim/config';
import type { Fate, LineFlow, YearResult } from '../sim/simulate';
import type { Proposal } from '../sim/types';

const R = schemeConfig.review;

export interface ReviewedProposal {
  id: number;
  trueQuality: number;
  novelty: number;
  elite: boolean;
  /** Null if nobody read it. */
  score: number | null;
  fate: Fate;
}

export interface YearReview {
  applied: number;
  /** Proposals at least one reviewer read. */
  read: number;
  /** Proposals each line carried, by line id. */
  flow: Record<string, LineFlow>;
  /** Proposals each block read, by block id. */
  reviewedBy: Record<string, number>;
  /** Best first, by what they were really worth. */
  funded: ReviewedProposal[];
  excellentApplied: number;
  excellentFunded: number;
  /** Excellent proposals that went unfunded: how many, how many from outside the elite schools, and why. */
  missed: number;
  missedOutside: number;
  missedBy: Partial<Record<Fate, number>>;
  /** The best few of them, best first. */
  topMissed: ReviewedProposal[];
}

export function reviewYear(result: YearResult): YearReview {
  const brief = (p: Proposal): ReviewedProposal => ({
    id: p.id,
    trueQuality: p.trueQuality,
    novelty: p.novelty,
    elite: p.elite,
    score: p.panelScore ?? null,
    fate: result.fates.get(p.id)!,
  });
  const byWorth = (a: Proposal, b: Proposal) => b.trueQuality - a.trueQuality;
  const excellent = result.pool.filter((p) => p.trueQuality >= R.excellent).sort(byWorth).map(brief);
  const missed = excellent.filter((p) => p.fate !== 'funded');
  const missedBy: Partial<Record<Fate, number>> = {};
  for (const p of missed) missedBy[p.fate] = (missedBy[p.fate] ?? 0) + 1;
  return {
    applied: result.pool.length,
    read: result.pool.filter((p) => p.panelScore !== undefined).length,
    flow: result.flow,
    reviewedBy: result.reviewedBy,
    funded: result.funded.slice().sort(byWorth).map(brief),
    excellentApplied: excellent.length,
    excellentFunded: excellent.length - missed.length,
    missed: missed.length,
    missedOutside: missed.filter((p) => !p.elite).length,
    missedBy,
    topMissed: missed.slice(0, R.topMissed),
  };
}
