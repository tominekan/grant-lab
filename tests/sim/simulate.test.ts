import { describe, expect, it } from 'vitest';
import { averageOver, series } from '../helpers';
import { generateProposals } from '../../src/sim/proposals';
import { makeRng } from '../../src/sim/rng';
import { line, reviewer } from '../../src/sim/scheme';
import { runYear } from '../../src/sim/simulate';
import { FUNDED_ID, POOL_ID, type Scheme } from '../../src/sim/types';

describe('makeRng', () => {
  it('replays the same sequence for the same seed', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('selection lines', () => {
  it('Random k straight from the pool is representative but not selective', () => {
    const scheme: Scheme = { reviewers: [], lines: [line(POOL_ID, 'out', FUNDED_ID, 'random', 8)], grantSlots: 8 };
    const D = averageOver(scheme, (r) => r.diversity);
    const Q = averageOver(scheme, (r) => r.quality);
    expect(D).toBeGreaterThanOrEqual(8.5);
    expect(Q).toBeGreaterThanOrEqual(1);
    expect(Q).toBeLessThanOrEqual(3);
  });

  it('Relevant Experts beat General Population on Quality but are less diverse', () => {
    const experts = series('relevantExperts');
    const publicPanel = series('generalPopulation');
    expect(averageOver(experts, (r) => r.quality)).toBeGreaterThan(averageOver(publicPanel, (r) => r.quality));
    expect(averageOver(experts, (r) => r.diversity)).toBeLessThan(averageOver(publicPanel, (r) => r.diversity));
  });

  it('cutting with Random k = 50 before Relevant Experts costs less than reviewing all 200', () => {
    const cut: Scheme = {
      reviewers: [reviewer('r1', 'relevantExperts')],
      lines: [line(POOL_ID, 'out', 'r1', 'random', 50), line('r1', 'all', FUNDED_ID, 'top', 8)],
      grantSlots: 8,
    };
    expect(averageOver(cut, (r) => r.cost)).toBeLessThan(averageOver(series('relevantExperts'), (r) => r.cost));
  });
});

describe('mixing bonus (emerges from averaging)', () => {
  const RE = series('relevantExperts');
  const URE = series('underrepRelevantExperts');
  const mixed = series('relevantExperts', 'underrepRelevantExperts');
  const sameTwice = series('underrepRelevantExperts', 'underrepRelevantExperts');
  const Q = (s: Scheme) => averageOver(s, (r) => r.quality, 200);
  const D = (s: Scheme) => averageOver(s, (r) => r.diversity, 200);

  it('a mixed panel beats Relevant Experts alone on Quality and Diversity', () => {
    expect(Q(mixed)).toBeGreaterThan(Q(RE));
    expect(D(mixed)).toBeGreaterThan(D(RE));
  });

  it('a mixed panel beats Underrepresented Relevant Experts alone on Quality', () => {
    expect(Q(mixed)).toBeGreaterThan(Q(URE));
  });

  it('different backgrounds beat more of the same', () => {
    expect(Q(mixed)).toBeGreaterThan(Q(sameTwice));
  });
});

describe('fan-out and fan-in', () => {
  it('never sends the same proposal down two lines from the same port', () => {
    const scheme: Scheme = {
      reviewers: [reviewer('a', 'generalScientists'), reviewer('b', 'generalScientists')],
      lines: [
        line(POOL_ID, 'out', 'a', 'random', 120, 1),
        line(POOL_ID, 'out', 'b', 'random', 120, 2),
        line('a', 'all', FUNDED_ID, 'passAll'),
        line('b', 'all', FUNDED_ID, 'passAll'),
      ],
      grantSlots: 1000,
    };
    const rng = makeRng(7);
    const r = runYear(scheme, generateProposals(rng), rng);
    // Line ① takes 120, line ② gets the 80 left over; no overlap.
    expect(r.reviewedBy).toEqual({ a: 120, b: 80 });
    expect(new Set(r.funded.map((p) => p.id)).size).toBe(200);
  });

  it('fans in as a union without duplicates', () => {
    const scheme: Scheme = {
      reviewers: [reviewer('a', 'generalScientists', 1), reviewer('b', 'relevantExperts', 2)],
      lines: [
        line(POOL_ID, 'out', 'a', 'passAll'),
        line('a', 'all', 'b', 'top', 30),
        line('a', 'accepted', 'b', 'passAll'),
        line('b', 'all', FUNDED_ID, 'top', 8),
      ],
      grantSlots: 8,
    };
    const rng = makeRng(3);
    const pool = generateProposals(rng);
    const r = runYear(scheme, pool, rng);
    expect(r.reviewedBy.b).toBeLessThanOrEqual(200);
    expect(r.reviewedBy.b).toBeGreaterThanOrEqual(30);
  });
});
