import { schemeConfig, type ReviewerType } from './config';
import { clamp01 } from './proposals';
import { gaussian, type Rng } from './rng';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type Port, type Proposal, type ReviewerNode, type Scheme } from './types';
import { topoOrder } from './validate';

const { mapping } = schemeConfig;

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Simulation parameters derived from a block's 1–10 stats. */
export function blockParams(type: ReviewerType) {
  const s = schemeConfig.blocks[type];
  return {
    costPerProposal: s.C * mapping.dollarsPerCostPoint,
    baseWeeks: (11 - s.S) * mapping.weeksPerSpeedPoint,
    noiseSD: (mapping.maxNoiseSD * (11 - s.Q)) / 10,
    bias: (mapping.maxBias * (10 - s.D)) / 9,
  };
}

export function stageWeeks(type: ReviewerType, reviewed: number): number {
  const f = mapping.stageTimeFixedShare;
  return blockParams(type).baseWeeks * (f + ((1 - f) * reviewed) / schemeConfig.proposals.basePerYear);
}

export interface YearOptions {
  /** Budget left, used for the 1–10 cost display. */
  budget?: number;
  /** "Early-career exodus" fast track: the resubmission cap doesn't apply this year. */
  capExempt?: boolean;
}

export interface YearResult {
  funded: Proposal[];
  /** Proposals sent down a Try-again line, already updated for next year (scores cleared). */
  resubmitted: Proposal[];
  autoRejected: number;
  overCapacity: number;
  reviewedBy: Record<string, number>;
  cost: number;
  weeks: number;
  quality: number;
  diversity: number;
  costDisplay: number;
  speedDisplay: number;
  /** Funded proposals that had been resubmitted at least once. */
  resubmitFunded: number;
  /** A resubmitted proposal with trueQuality ≥ successMinQuality was funded. */
  starResubmitFunded: boolean;
  /** Everyone who applied this year, with the scores they got. */
  pool: Proposal[];
  /** By proposal id. */
  fates: Map<number, Fate>;
  /** By line id. */
  flow: Record<string, LineFlow>;
  poolSize: number;
  poolNonEliteShare: number;
}

/**
 * What became of a proposal this year. 'overCapacity' reached Funded but found no slot left;
 * 'notPicked' cleared its last reviewer's bar but no line carried it on.
 */
export type Fate = 'funded' | 'waiting' | 'overCapacity' | 'belowBar' | 'notPicked' | 'unread';

/** Proposals one line carried this year. */
export interface LineFlow {
  total: number;
  elite: number;
}

function sample<T>(items: T[], k: number, rng: Rng): T[] {
  const copy = items.slice();
  const n = Math.min(k, copy.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

/** Lines from the same port pick in this order; two of a kind pick in the order they were drawn. */
const PICK_ORDER: LineKind[] = ['best', 'lottery', 'everyone', 'tryAgain'];

/** The lines leaving a port, in the order they pick proposals. */
export function linesInPickOrder(lines: Line[], from: string, port: Port): Line[] {
  return lines
    .filter((l) => l.from === from && l.port === port)
    .sort((a, b) => PICK_ORDER.indexOf(a.kind) - PICK_ORDER.indexOf(b.kind));
}

/** The most proposals a line can take. The player picks a size; this is the only place it becomes a number. */
export function lineLimit(line: Line, grantSlots: number): number {
  if (line.kind === 'everyone' || line.kind === 'tryAgain') return Infinity;
  if (line.to === FUNDED_ID) return grantSlots;
  const { pool, shortlist } = schemeConfig.lineSizes;
  return line.from === POOL_ID ? pool[line.size] : shortlist[line.size] * grantSlots;
}

function selectForLine(line: Line, limit: number, available: Proposal[], node: ReviewerNode | undefined, rng: Rng): Proposal[] {
  switch (line.kind) {
    case 'everyone':
    case 'tryAgain':
      return available.slice();
    case 'best':
      return available
        .slice()
        .sort((a, b) => (b.panelScore ?? -1) - (a.panelScore ?? -1))
        .slice(0, limit);
    case 'lottery':
      // Out of Reviewed, only proposals over the bar get a ticket. Elsewhere everyone does.
      return sample(node && line.port === 'reviewed' ? available.filter((p) => p.panelScore! >= node.bar) : available, limit, rng);
  }
}

export function qualityScore(funded: Proposal[], pool: Proposal[]): number {
  const n = funded.length;
  if (n === 0 || pool.length === 0) return 1;
  const poolMean = mean(pool.map((p) => p.trueQuality));
  const best = pool.map((p) => p.trueQuality).sort((a, b) => b - a).slice(0, n);
  const denom = mean(best) - poolMean;
  if (denom <= 1e-9) return 1;
  return clamp(1 + (9 * (mean(funded.map((p) => p.trueQuality)) - poolMean)) / denom, 1, 10);
}

const nonEliteShare = (ps: Proposal[]) => (ps.length ? ps.filter((p) => !p.elite).length / ps.length : 0);

export function diversityScore(funded: Proposal[], pool: Proposal[]): number {
  if (funded.length === 0 || pool.length === 0) return 1;
  const poolNE = nonEliteShare(pool);
  const poolNov = mean(pool.map((p) => p.novelty));
  const instRatio = poolNE > 0 ? Math.min(1, nonEliteShare(funded) / poolNE) : 1;
  const novRatio = poolNov > 0 ? Math.min(1, mean(funded.map((p) => p.novelty)) / poolNov) : 1;
  return 1 + 9 * (0.5 * instRatio + 0.5 * novRatio);
}

export function costDisplay(cost: number, budget: number): number {
  if (budget <= 0) return 10;
  return clamp(Math.round((cost / budget) * 10), 1, 10);
}

export function speedDisplay(weeks: number): number {
  const { speedOffsetWeeks, weeksPerDisplayPoint } = schemeConfig.display;
  return clamp(Math.round(10 - (weeks - speedOffsetWeeks) / weeksPerDisplayPoint), 1, 10);
}

/** Yearly public-trust drift from how well the scheme did. */
export function trustDrift(quality: number, diversity: number): number {
  const t = schemeConfig.trust;
  const raw = t.driftPerQualityPoint * (quality - 5) + t.driftPerDiversityPoint * (diversity - 5);
  return clamp(Math.round(raw), -t.maxDrift, t.maxDrift);
}

/**
 * Run one year of review. Assumes the scheme passed validateScheme.
 * The input pool is not mutated.
 */
export function runYear(scheme: Scheme, inputPool: Proposal[], rng: Rng, opts: YearOptions = {}): YearResult {
  const pool = inputPool.map((p) => ({ ...p, scores: p.scores.slice() }));
  const nodes = new Map(scheme.reviewers.map((r) => [r.id, r]));
  const incoming = new Map<string, Map<number, Proposal>>();
  const finish = new Map<string, number>([[POOL_ID, 0]]);
  const resubmitted = new Map<number, Proposal>();
  const reviewedBy: Record<string, number> = {};
  const blindSpots = new Map<string, number>();
  const flow: Record<string, LineFlow> = {};
  /** Proposals below the bar of the last block that read them. */
  const belowBar = new Set<number>();
  let cost = 0;

  const linesFrom = (id: string, port: Port) => linesInPickOrder(scheme.lines, id, port);
  const sameYearInto = (id: string) => scheme.lines.filter((l) => l.to === id && l.kind !== 'tryAgain');

  const deliver = (to: string, ps: Proposal[]) => {
    let m = incoming.get(to);
    if (!m) incoming.set(to, (m = new Map()));
    for (const p of ps) m.set(p.id, p);
  };

  const dispatch = (fromId: string, port: Port, proposals: Proposal[]) => {
    let unclaimed = proposals;
    for (const line of linesFrom(fromId, port)) {
      const taken = selectForLine(line, lineLimit(line, scheme.grantSlots), unclaimed, nodes.get(fromId), rng);
      flow[line.id] = { total: taken.length, elite: taken.filter((p) => p.elite).length };
      const takenIds = new Set(taken.map((p) => p.id));
      unclaimed = unclaimed.filter((p) => !takenIds.has(p.id));
      if (line.kind === 'tryAgain') for (const p of taken) resubmitted.set(p.id, p);
      else deliver(line.to, taken);
    }
  };

  for (const id of topoOrder(scheme)) {
    if (id === POOL_ID) {
      dispatch(POOL_ID, 'out', pool);
      continue;
    }
    if (id === FUNDED_ID) continue;
    const node = nodes.get(id)!;
    const reviewed = [...(incoming.get(id)?.values() ?? [])];
    const params = blockParams(node.type);

    for (const p of reviewed) {
      const key = `${p.id}:${node.type}`;
      let blind = blindSpots.get(key);
      if (blind === undefined) blindSpots.set(key, (blind = gaussian(rng, 0, mapping.blindSpotSD)));
      const score = clamp01(
        p.trueQuality +
          gaussian(rng, 0, params.noiseSD) +
          blind +
          params.bias * (p.elite ? 1 : 0) -
          params.bias * p.novelty,
      );
      p.scores.push(score);
      p.panelScore = mean(p.scores);
    }

    reviewedBy[id] = reviewed.length;
    cost += params.costPerProposal * reviewed.length;
    const arrival = Math.max(0, ...sameYearInto(id).map((l) => finish.get(l.from) ?? 0));
    finish.set(id, arrival + stageWeeks(node.type, reviewed.length));

    const turnedDown = reviewed.filter((p) => p.panelScore! < node.bar);
    for (const p of reviewed) belowBar.delete(p.id);
    for (const p of turnedDown) belowBar.add(p.id);
    dispatch(id, 'reviewed', reviewed);
    dispatch(id, 'turnedDown', turnedDown);
  }

  // Funded: top grantSlots by panelScore; unscored proposals rank below scored ones, in random order.
  const arrivals = [...(incoming.get(FUNDED_ID)?.values() ?? [])];
  const scored = arrivals.filter((p) => p.panelScore !== undefined).sort((a, b) => b.panelScore! - a.panelScore!);
  const unscored = sample(
    arrivals.filter((p) => p.panelScore === undefined),
    arrivals.length,
    rng,
  );
  const funded = [...scored, ...unscored].slice(0, scheme.grantSlots);
  const fundedIds = new Set(funded.map((p) => p.id));
  const weeks = Math.max(0, ...sameYearInto(FUNDED_ID).map((l) => finish.get(l.from) ?? 0));

  // Resubmissions: funded wins; the cap auto-rejects a third attempt.
  const { maxResubmissions } = schemeConfig.limbo;
  let autoRejected = 0;
  const nextYear: Proposal[] = [];
  for (const p of resubmitted.values()) {
    if (fundedIds.has(p.id)) continue;
    if (p.resubmissions >= maxResubmissions && !opts.capExempt) {
      autoRejected++;
      continue;
    }
    nextYear.push({
      ...p,
      scores: [],
      panelScore: undefined,
      resubmissions: p.resubmissions + 1,
      yearsWaiting: p.yearsWaiting + 1,
    });
  }

  const waitingIds = new Set(nextYear.map((p) => p.id));
  const arrivedIds = new Set(arrivals.map((p) => p.id));
  const fateOf = (p: Proposal): Fate => {
    if (fundedIds.has(p.id)) return 'funded';
    if (waitingIds.has(p.id)) return 'waiting';
    if (arrivedIds.has(p.id)) return 'overCapacity';
    if (p.panelScore === undefined) return 'unread';
    return belowBar.has(p.id) ? 'belowBar' : 'notPicked';
  };

  const quality = qualityScore(funded, pool);
  const diversity = diversityScore(funded, pool);
  const resubFunded = funded.filter((p) => p.resubmissions >= 1);

  return {
    funded,
    resubmitted: nextYear,
    autoRejected,
    overCapacity: Math.max(0, arrivals.length - scheme.grantSlots),
    reviewedBy,
    cost,
    weeks,
    quality,
    diversity,
    costDisplay: costDisplay(cost, opts.budget ?? schemeConfig.budget.startingBudget),
    speedDisplay: speedDisplay(weeks),
    resubmitFunded: resubFunded.length,
    starResubmitFunded: resubFunded.some((p) => p.trueQuality >= schemeConfig.scenarios.successMinQuality),
    pool,
    fates: new Map(pool.map((p) => [p.id, fateOf(p)])),
    flow,
    poolSize: pool.length,
    poolNonEliteShare: nonEliteShare(pool),
  };
}
