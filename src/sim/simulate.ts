import { schemeConfig, type ReviewerType } from './config';
import { clamp01 } from './proposals';
import { gaussian, type Rng } from './rng';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type Port, type Proposal, type Scheme } from './types';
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
}

export interface YearResult {
  funded: Proposal[];
  overCapacity: number;
  reviewedBy: Record<string, number>;
  cost: number;
  weeks: number;
  quality: number;
  diversity: number;
  costDisplay: number;
  speedDisplay: number;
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
export type Fate = 'funded' | 'overCapacity' | 'belowBar' | 'notPicked' | 'unread';

/** Proposals one line carried this year. */
export interface LineFlow {
  total: number;
  elite: number;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const copy = items.slice();
  for (let i = 0; i < copy.length; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const lineFlow = (ps: Proposal[]): LineFlow => ({ total: ps.length, elite: ps.filter((p) => p.elite).length });

/** Lines from the same port pick in this order; two of a kind pick in the order they were drawn. */
const PICK_ORDER: LineKind[] = ['best', 'lottery', 'everyone'];

/** The lines leaving a port, in the order they pick proposals. */
export function linesInPickOrder(lines: Line[], from: string, port: Port): Line[] {
  return lines
    .filter((l) => l.from === from && l.port === port)
    .sort(byPickOrder);
}

const byPickOrder = (a: Line, b: Line) => PICK_ORDER.indexOf(a.kind) - PICK_ORDER.indexOf(b.kind);

/** The lines into Funded. They split the grants evenly; any left over go one each to the first few. */
const linesIntoFunded = (scheme: Scheme) => scheme.lines.filter((l) => l.to === FUNDED_ID).sort(byPickOrder);

/** The most proposals a line can take. The player picks a size; this is the only place it becomes a number. */
export function lineLimit(line: Line, scheme: Scheme): number {
  if (line.kind === 'everyone') return Infinity;
  if (line.to === FUNDED_ID) {
    const lines = linesIntoFunded(scheme);
    const before = lines.findIndex((l) => l.id === line.id);
    return Math.ceil((scheme.grantSlots - before) / lines.length);
  }
  const { pool, shortlist } = schemeConfig.lineSizes;
  return line.from === POOL_ID ? pool[line.size] : shortlist[line.size] * scheme.grantSlots;
}

/** Everyone a line could take, in the order it would take them. */
function rankForLine(line: Line, available: Proposal[], rng: Rng): Proposal[] {
  // Nothing to rank by straight out of the pool, so the order is a draw.
  if (line.kind === 'lottery' || line.from === POOL_ID) return shuffle(available, rng);
  return available.slice().sort((a, b) => b.panelScore! - a.panelScore!);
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
  const reviewedBy: Record<string, number> = {};
  const blindSpots = new Map<string, number>();
  const flow: Record<string, LineFlow> = {};
  /** By line into Funded: its candidates in order, past its own share, in case another line falls short. */
  const candidates = new Map<string, Proposal[]>();
  /** Proposals below the bar of the last block that read them. */
  const belowBar = new Set<number>();
  let cost = 0;

  const linesFrom = (id: string, port: Port) => linesInPickOrder(scheme.lines, id, port);
  const linesInto = (id: string) => scheme.lines.filter((l) => l.to === id);

  const deliver = (to: string, ps: Proposal[]) => {
    let m = incoming.get(to);
    if (!m) incoming.set(to, (m = new Map()));
    for (const p of ps) m.set(p.id, p);
  };

  const dispatch = (fromId: string, port: Port, proposals: Proposal[]) => {
    let unclaimed = proposals;
    const lines = linesFrom(fromId, port);
    for (const [i, line] of lines.entries()) {
      // Everyone lines pick last and deal what is left evenly between them.
      const sharers = line.kind === 'everyone' ? lines.length - i : 1;
      const available = sharers > 1 ? shuffle(unclaimed, rng).slice(0, Math.ceil(unclaimed.length / sharers)) : unclaimed;
      const ranked = rankForLine(line, available, rng);
      const taken = ranked.slice(0, lineLimit(line, scheme));
      flow[line.id] = lineFlow(taken);
      if (line.to === FUNDED_ID) candidates.set(line.id, ranked);
      const takenIds = new Set(taken.map((p) => p.id));
      unclaimed = unclaimed.filter((p) => !takenIds.has(p.id));
      deliver(line.to, taken);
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
    const arrival = Math.max(0, ...linesInto(id).map((l) => finish.get(l.from) ?? 0));
    finish.set(id, arrival + stageWeeks(node.type, reviewed.length));

    const turnedDown = reviewed.filter((p) => p.panelScore! < node.bar);
    for (const p of reviewed) belowBar.delete(p.id);
    for (const p of turnedDown) belowBar.add(p.id);
    dispatch(id, 'passed', reviewed.filter((p) => p.panelScore! >= node.bar));
    dispatch(id, 'turnedDown', turnedDown);
  }

  // Funded: the lines take turns giving a grant to their next candidate. That is an even split, and
  // when one runs out (or its pick already has a grant) the others fill the slots it leaves.
  const fundedIds = new Set<number>();
  const funded: Proposal[] = [];
  const turns = linesIntoFunded(scheme).map((line) => ({ line, queue: candidates.get(line.id) ?? [], grants: [] as Proposal[] }));
  for (let gave = true; gave && funded.length < scheme.grantSlots; ) {
    gave = false;
    for (const { queue, grants } of turns) {
      if (funded.length === scheme.grantSlots) break;
      const next = queue.find((p) => !fundedIds.has(p.id));
      if (!next) continue;
      fundedIds.add(next.id);
      funded.push(next);
      grants.push(next);
      gave = true;
    }
  }
  for (const { line, grants } of turns) if (line.kind !== 'everyone') flow[line.id] = lineFlow(grants);
  const arrivals = [...(incoming.get(FUNDED_ID)?.values() ?? [])];
  const weeks = Math.max(0, ...linesInto(FUNDED_ID).map((l) => finish.get(l.from) ?? 0));

  const arrivedIds = new Set(arrivals.map((p) => p.id));
  const fateOf = (p: Proposal): Fate => {
    if (fundedIds.has(p.id)) return 'funded';
    if (arrivedIds.has(p.id)) return 'overCapacity';
    if (p.panelScore === undefined) return 'unread';
    return belowBar.has(p.id) ? 'belowBar' : 'notPicked';
  };

  const quality = qualityScore(funded, pool);
  const diversity = diversityScore(funded, pool);

  return {
    funded,
    overCapacity: arrivals.filter((p) => !fundedIds.has(p.id)).length,
    reviewedBy,
    cost,
    weeks,
    quality,
    diversity,
    costDisplay: costDisplay(cost, opts.budget ?? schemeConfig.budget.startingBudget),
    speedDisplay: speedDisplay(weeks),
    pool,
    fates: new Map(pool.map((p) => [p.id, fateOf(p)])),
    flow,
    poolSize: pool.length,
    poolNonEliteShare: nonEliteShare(pool),
  };
}
