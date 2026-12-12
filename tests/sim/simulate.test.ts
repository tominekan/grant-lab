import { describe, expect, it } from 'vitest';
import { averageOver, series } from '../helpers';
import { generateProposals } from '../../src/sim/proposals';
import { makeRng } from '../../src/sim/rng';
import { line, reviewer } from '../../src/sim/scheme';
import { schemeConfig } from '../../src/sim/config';
import { lineLimit, runYear } from '../../src/sim/simulate';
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
    const scheme: Scheme = { reviewers: [], lines: [line(POOL_ID, 'out', FUNDED_ID, 'lottery')], grantSlots: 8 };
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

  it('a Some lottery before Relevant Experts costs less than reviewing all 200', () => {
    const cut: Scheme = {
      reviewers: [reviewer('r1', 'relevantExperts')],
      lines: [line(POOL_ID, 'out', 'r1', 'lottery', 'some'), line('r1', 'reviewed', FUNDED_ID, 'best')],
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
        line(POOL_ID, 'out', 'a', 'lottery', 'many'),
        line(POOL_ID, 'out', 'b', 'everyone'),
        line('a', 'reviewed', FUNDED_ID, 'everyone'),
        line('b', 'reviewed', FUNDED_ID, 'everyone'),
      ],
      grantSlots: 1000,
    };
    const rng = makeRng(7);
    const r = runYear(scheme, generateProposals(rng), rng);
    // The lottery takes 100, Everyone gets the 100 left over; no overlap.
    expect(r.reviewedBy).toEqual({ a: 100, b: 100 });
    expect(new Set(r.funded.map((p) => p.id)).size).toBe(200);
  });

  it('fans in as a union without duplicates', () => {
    const scheme: Scheme = {
      reviewers: [reviewer('a', 'generalScientists', 1), reviewer('b', 'relevantExperts', 2)],
      lines: [
        line(POOL_ID, 'out', 'a', 'everyone'),
        line('a', 'reviewed', 'b', 'best', 'some'),
        line('a', 'turnedDown', 'b', 'everyone'),
        line('b', 'reviewed', FUNDED_ID, 'best'),
      ],
      grantSlots: 8,
    };
    const rng = makeRng(3);
    const pool = generateProposals(rng);
    const r = runYear(scheme, pool, rng);
    expect(r.reviewedBy.b).toBeLessThanOrEqual(200);
    expect(r.reviewedBy.b).toBeGreaterThanOrEqual(32);
  });
});

describe('who picks first from a shared output', () => {
  // One reviewer whose lines all leave Reviewed, drawn in the "wrong" order on purpose.
  const yearOf = (lines: Scheme['lines'], bar = 0, grantSlots = 10) => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('a', 'relevantExperts', 1), bar }, reviewer('b', 'generalPopulation', 2), reviewer('c', 'generalPopulation', 2)],
      lines: [line(POOL_ID, 'out', 'a', 'everyone'), ...lines, line('b', 'reviewed', FUNDED_ID, 'everyone'), line('c', 'reviewed', FUNDED_ID, 'everyone')],
      grantSlots,
    };
    const rng = makeRng(5);
    return runYear(scheme, generateProposals(rng), rng);
  };

  it('Best picks before Lottery, whichever was drawn first', () => {
    const r = yearOf([line('a', 'reviewed', 'b', 'lottery', 'many'), line('a', 'reviewed', 'c', 'best', 'few')]);
    expect(r.reviewedBy).toMatchObject({ b: 80, c: 20 });
    const byFirstScore = r.pool.slice().sort((x, y) => y.scores[0]! - x.scores[0]!);
    // c's proposals are exactly the 20 that a scored highest: all read twice, in a's top 20.
    expect(byFirstScore.slice(0, 20).every((p) => p.scores.length === 2)).toBe(true);
  });

  it('Everyone takes whatever Best and Lottery left', () => {
    const r = yearOf([line('a', 'reviewed', 'b', 'everyone'), line('a', 'reviewed', 'c', 'best', 'some')]);
    expect(r.reviewedBy).toMatchObject({ b: 160, c: 40 });
  });

  it('Try again next year sends back everyone no other line wanted', () => {
    const r = yearOf([line('a', 'turnedDown', POOL_ID, 'tryAgain'), line('a', 'turnedDown', 'b', 'best', 'few')], 1, 10);
    expect(r.reviewedBy.b).toBe(20);
    expect(r.resubmitted).toHaveLength(180);
  });
});

describe('line sizes', () => {
  const { pool, shortlist } = schemeConfig.lineSizes;
  const sizes = ['few', 'some', 'many'] as const;

  it('out of the pool, a size is a fixed number of applications', () => {
    for (const size of sizes) {
      const l = line(POOL_ID, 'out', 'a', 'lottery', size);
      expect(lineLimit(l, 8)).toBe(pool[size]);
      expect(lineLimit(l, 20)).toBe(pool[size]);
    }
  });

  it('between reviewers, a size grows with the number of grants', () => {
    for (const size of sizes)
      for (const kind of ['best', 'lottery'] as const) {
        expect(lineLimit(line('a', 'reviewed', 'b', kind, size), 8)).toBe(8 * shortlist[size]);
        expect(lineLimit(line('a', 'reviewed', 'b', kind, size), 20)).toBe(20 * shortlist[size]);
      }
  });

  it('into Funded, the size is ignored and the line fills the grant slots', () => {
    for (const size of sizes) {
      expect(lineLimit(line('a', 'reviewed', FUNDED_ID, 'best', size), 8)).toBe(8);
      expect(lineLimit(line(POOL_ID, 'out', FUNDED_ID, 'lottery', size), 5)).toBe(5);
    }
  });

  it('Everyone and Try again have no limit', () => {
    expect(lineLimit(line('a', 'reviewed', FUNDED_ID, 'everyone', 'few'), 8)).toBe(Infinity);
    expect(lineLimit(line('a', 'turnedDown', POOL_ID, 'tryAgain', 'few'), 8)).toBe(Infinity);
  });

  // What the editor's notes promise about each size.
  it('reading more of the pool costs more, takes longer and finds better work', () => {
    const [few, some, many] = sizes.map((size): Scheme => ({
      reviewers: [reviewer('a', 'relevantExperts')],
      lines: [line(POOL_ID, 'out', 'a', 'lottery', size), line('a', 'reviewed', FUNDED_ID, 'best')],
      grantSlots: 8,
    }));
    for (const pick of ['cost', 'weeks', 'quality'] as const) {
      const [f, s, m] = [few!, some!, many!].map((x) => averageOver(x, (r) => r[pick]));
      expect(f!).toBeLessThan(s!);
      expect(s!).toBeLessThan(m!);
    }
  });

  it.each(['best', 'lottery'] as const)('a longer %s shortlist costs more, takes longer and finds better work', (kind) => {
    const [few, some, many] = sizes.map((size): Scheme => ({
      reviewers: [reviewer('a', 'generalScientists', 1), reviewer('b', 'relevantExperts', 2)],
      lines: [line(POOL_ID, 'out', 'a', 'everyone'), line('a', 'reviewed', 'b', kind, size), line('b', 'reviewed', FUNDED_ID, 'best')],
      grantSlots: 8,
    }));
    for (const pick of ['cost', 'weeks', 'quality'] as const) {
      const [f, s, m] = [few!, some!, many!].map((x) => averageOver(x, (r) => r[pick]));
      expect(f!).toBeLessThan(s!);
      expect(s!).toBeLessThan(m!);
    }
  });
});

describe('the quality bar', () => {
  const year = (port: 'reviewed' | 'turnedDown', bar = 0.6) => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('a', 'relevantExperts'), bar }],
      lines: [line(POOL_ID, 'out', 'a', 'everyone'), line('a', port, FUNDED_ID, 'lottery')],
      grantSlots: 30,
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
