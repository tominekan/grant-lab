import { describe, expect, it } from 'vitest';
import { schemeConfig } from '../../src/sim/config';
import { makeRng } from '../../src/sim/rng';
import { line, reviewer } from '../../src/sim/scheme';
import { runYear } from '../../src/sim/simulate';
import { FUNDED_ID, POOL_ID, type Proposal, type Scheme } from '../../src/sim/types';
import { buildYearPool, newWorld, playYear, type WorldState } from '../../src/sim/world';

/** General Scientists; best 8 → Funded; those turned down optionally try again. */
function limboScheme(resubmit: boolean): Scheme {
  return {
    reviewers: [reviewer('r1', 'generalScientists')],
    lines: [
      line(POOL_ID, 'out', 'r1', 'everyone'),
      line('r1', 'reviewed', FUNDED_ID, 'best', 8),
      ...(resubmit ? [line('r1', 'turnedDown', POOL_ID, 'tryAgain')] : []),
    ],
    grantSlots: 8,
  };
}

describe('resubmissions', () => {
  it('auto-rejects a third attempt so a proposal is never reviewed a 4th time', () => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('r1', 'generalScientists'), bar: 2 }], // everything turned down
      lines: [
        line(POOL_ID, 'out', 'r1', 'everyone'),
        line('r1', 'reviewed', FUNDED_ID, 'lottery', 8),
        line('r1', 'turnedDown', POOL_ID, 'tryAgain'),
      ],
      grantSlots: 8,
    };
    const rng = makeRng(1);
    let pool: Proposal[] = [
      { id: 1, trueQuality: 0.5, novelty: 0.5, elite: false, scores: [], resubmissions: 0, yearsWaiting: 0 },
    ];
    const resubs: number[] = [];
    let reviews = 0;
    for (let year = 0; year < 5 && pool.length; year++) {
      const r = runYear(scheme, pool, rng);
      reviews += r.reviewedBy.r1;
      if (r.autoRejected) resubs.push(-1);
      pool = r.resubmitted;
      if (pool[0]) resubs.push(pool[0].resubmissions);
      expect(pool.every((p) => p.scores.length === 0 && p.panelScore === undefined)).toBe(true);
    }
    expect(resubs).toEqual([1, 2, -1]);
    expect(reviews).toBe(3);
  });

  it('limbo shrinks the non-elite share of the applicant pool over 5 years', () => {
    const shareAfter5 = (scheme: Scheme) => {
      let total = 0;
      for (let seed = 0; seed < 20; seed++) {
        let world = newWorld();
        const rng = makeRng(seed);
        for (let y = 0; y < 5; y++) world = playYear(world, scheme, rng).world;
        total += world.history.slice(1).reduce((a, r) => a + r.poolNonEliteShare, 0) / 4;
      }
      return total / 20;
    };
    expect(shareAfter5(limboScheme(true))).toBeLessThan(shareAfter5(limboScheme(false)));
  });

  it('the backlog never holds a funded or dropped-out proposal', () => {
    const scheme: Scheme = {
      reviewers: [{ ...reviewer('r1', 'generalScientists'), bar: 0.95 }],
      lines: [
        line(POOL_ID, 'out', 'r1', 'everyone'),
        line('r1', 'reviewed', FUNDED_ID, 'best', 8),
        // With a bar this high, the best 8 can also sit in Turned down: funded must win.
        line('r1', 'turnedDown', POOL_ID, 'tryAgain'),
      ],
      grantSlots: 8,
    };
    const rng = makeRng(11);
    let world: WorldState = newWorld();
    const funded = new Set<number>();
    for (let y = 0; y < 6; y++) {
      const before = new Set(world.backlog.map((p) => p.id));
      const { pool, nextId } = buildYearPool(world, rng);
      const poolIds = new Set(pool.map((p) => p.id));
      const dropped = [...before].filter((id) => !poolIds.has(id));
      const r = runYear(scheme, pool, rng);
      r.funded.forEach((p) => funded.add(p.id));
      for (const p of r.resubmitted) {
        expect(funded.has(p.id)).toBe(false);
        expect(dropped.includes(p.id)).toBe(false);
        expect(poolIds.has(p.id)).toBe(true);
      }
      world = { ...world, year: world.year + 1, nextId, backlog: r.resubmitted };
    }
    expect(funded.size).toBeGreaterThan(0);
  });

  it('waiting proposals improve before they are reviewed again', () => {
    const world: WorldState = {
      ...newWorld(),
      applicantMultiplier: 0,
      backlog: Array.from({ length: 50 }, (_, i) => ({
        id: i, trueQuality: 0.5, novelty: 0.5, elite: true, scores: [], resubmissions: 1, yearsWaiting: 1,
      })),
    };
    const { pool, droppedElite } = buildYearPool(world, makeRng(2));
    expect(pool.length + droppedElite).toBe(50);
    expect(pool.every((p) => p.trueQuality === 0.5 + schemeConfig.limbo.improvement)).toBe(true);
  });
});
