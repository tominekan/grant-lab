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
  it('a lottery straight from the pool is representative but not selective', () => {
    const scheme: Scheme = { reviewers: [], lines: [line(POOL_ID, 'out', FUNDED_ID, 'lottery', 8)], grantSlots: 8 };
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

  it('a lottery of 50 before Relevant Experts costs less than reviewing all 200', () => {
    const cut: Scheme = {
      reviewers: [reviewer('r1', 'relevantExperts')],
      lines: [line(POOL_ID, 'out', 'r1', 'lottery', 50), line('r1', 'reviewed', FUNDED_ID, 'best', 8)],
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
        line(POOL_ID, 'out', 'a', 'lottery', 120),
        line(POOL_ID, 'out', 'b', 'lottery', 120),
        line('a', 'reviewed', FUNDED_ID, 'everyone'),
        line('b', 'reviewed', FUNDED_ID, 'everyone'),
      ],
      grantSlots: 1000,
    };
    const rng = makeRng(7);
    const r = runYear(scheme, generateProposals(rng), rng);
    // The first line drawn takes 120, the second gets the 80 left over; no overlap.
    expect(r.reviewedBy).toEqual({ a: 120, b: 80 });
    expect(new Set(r.funded.map((p) => p.id)).size).toBe(200);
  });

  it('fans in as a union without duplicates', () => {
    const scheme: Scheme = {
      reviewers: [reviewer('a', 'generalScientists', 1), reviewer('b', 'relevantExperts', 2)],
      lines: [
        line(POOL_ID, 'out', 'a', 'everyone'),
        line('a', 'reviewed', 'b', 'best', 30),
        line('a', 'turnedDown', 'b', 'everyone'),
        line('b', 'reviewed', FUNDED_ID, 'best', 8),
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

describe('who picks first from a shared output', () => {
  // One reviewer whose lines all leave Reviewed, drawn in the "wrong" order on purpose.
  const yearOf = (lines: Scheme['lines'], bar = 0) => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('a', 'relevantExperts', 1), bar }, reviewer('b', 'generalPopulation', 2), reviewer('c', 'generalPopulation', 2)],
      lines: [line(POOL_ID, 'out', 'a', 'everyone'), ...lines, line('b', 'reviewed', FUNDED_ID, 'everyone'), line('c', 'reviewed', FUNDED_ID, 'everyone')],
      grantSlots: 1000,
    };
    const rng = makeRng(5);
    return runYear(scheme, generateProposals(rng), rng);
  };
  const firstScores = (r: ReturnType<typeof yearOf>) => r.funded.map((p) => p.scores[0]!).sort((x, y) => y - x);

  it('Best picks before Lottery, whichever was drawn first', () => {
    const r = yearOf([line('a', 'reviewed', 'b', 'lottery', 190), line('a', 'reviewed', 'c', 'best', 10)]);
    expect(r.reviewedBy).toMatchObject({ b: 190, c: 10 });
    const s = firstScores(yearOf([line('a', 'reviewed', 'b', 'lottery', 5), line('a', 'reviewed', FUNDED_ID, 'best', 10)]));
    const all = firstScores(yearOf([line('a', 'reviewed', FUNDED_ID, 'everyone')]));
    expect(s.slice(0, 10)).toEqual(all.slice(0, 10));
  });

  it('Everyone takes whatever Best and Lottery left', () => {
    const r = yearOf([line('a', 'reviewed', 'b', 'everyone'), line('a', 'reviewed', 'c', 'best', 30)]);
    expect(r.reviewedBy).toMatchObject({ b: 170, c: 30 });
  });

  it('Try again next year only takes proposals no other line wanted', () => {
    const r = yearOf([line('a', 'turnedDown', POOL_ID, 'tryAgain'), line('a', 'turnedDown', 'b', 'best', 20)], 1);
    expect(r.reviewedBy.b).toBe(20);
    expect(r.resubmitted).toHaveLength(180);
  });
});

describe('the quality bar', () => {
  const year = (port: 'reviewed' | 'turnedDown', bar = 0.6) => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('a', 'relevantExperts'), bar }],
      lines: [line(POOL_ID, 'out', 'a', 'everyone'), line('a', port, FUNDED_ID, 'lottery', 30)],
      grantSlots: 1000,
    };
    const rng = makeRng(9);
    return runYear(scheme, generateProposals(rng), rng).funded;
  };

  it('a lottery out of Reviewed only draws from proposals over the bar', () => {
    const funded = year('reviewed');
    expect(funded).toHaveLength(30);
    expect(funded.every((p) => p.panelScore! >= 0.6)).toBe(true);
  });

  it('a lottery out of Turned down only sees proposals below it', () => {
    const funded = year('turnedDown');
    expect(funded).toHaveLength(30);
    expect(funded.every((p) => p.panelScore! < 0.6)).toBe(true);
  });

  it('nothing is turned down at a bar of 0', () => {
    expect(year('turnedDown', 0)).toHaveLength(0);
  });
});
