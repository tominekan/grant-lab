import type { ReviewerType } from '../src/sim/config';
import { generateProposals } from '../src/sim/proposals';
import { makeRng } from '../src/sim/rng';
import { line, reviewer } from '../src/sim/scheme';
import { runYear, type YearResult } from '../src/sim/simulate';
import { FUNDED_ID, POOL_ID, type Scheme } from '../src/sim/types';

/** Average a stat over many seeded years, each with a fresh pool. */
export function averageOver(scheme: Scheme, pick: (r: YearResult) => number, runs = 60, seed = 1): number {
  let total = 0;
  for (let i = 0; i < runs; i++) {
    const rng = makeRng(seed + i);
    total += pick(runYear(scheme, generateProposals(rng), rng));
  }
  return total / runs;
}

/** Pool → (pass all) → each block in series → Top 8 → Funded. */
export function series(...types: ReviewerType[]): Scheme {
  const reviewers = types.map((t, i) => reviewer(`r${i + 1}`, t, i + 1));
  const lines = [line(POOL_ID, 'out', 'r1', 'passAll')];
  for (let i = 1; i < reviewers.length; i++) lines.push(line(`r${i}`, 'all', `r${i + 1}`, 'passAll'));
  lines.push(line(`r${reviewers.length}`, 'all', FUNDED_ID, 'top', 8));
  return { reviewers, lines, grantSlots: 8 };
}
