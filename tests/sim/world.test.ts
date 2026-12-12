import { describe, expect, it } from 'vitest';
import { schemeConfig } from '../../src/sim/config';
import { makeRng } from '../../src/sim/rng';
import { DEFAULT_SCHEME } from '../../src/sim/scheme';
import { newWorld, playYear, type WorldState } from '../../src/sim/world';

const { basePerYear, eliteShare } = schemeConfig.proposals;

describe('playYear', () => {
  it('moves on a year, records it, and starts each year with a fresh pool', () => {
    const rng = makeRng(1);
    const seen = new Set<number>();
    let world: WorldState = newWorld();
    for (let y = 1; y <= 4; y++) {
      const played = playYear(world, DEFAULT_SCHEME, rng);
      expect(played.result.pool).toHaveLength(basePerYear);
      // Nobody carries over: every id is new.
      for (const p of played.result.pool) {
        expect(seen.has(p.id)).toBe(false);
        seen.add(p.id);
      }
      world = played.world;
      expect(world.year).toBe(y + 1);
      expect(world.history.map((r) => r.year)).toEqual(Array.from({ length: y }, (_, i) => i + 1));
    }
  });

  it('does not mutate the world it is given', () => {
    const world = Object.freeze(newWorld());
    playYear(world, DEFAULT_SCHEME, makeRng(1));
    expect(world).toEqual(newWorld());
  });

  it('brings more applicants from outside the elite schools only in the years it covers', () => {
    const world = { ...newWorld(), nonEliteMultiplier: { value: 1.5, fromYear: 2, untilYear: 3 } };
    const outside = (year: number) =>
      playYear({ ...world, year }, DEFAULT_SCHEME, makeRng(1)).result.pool.filter((p) => !p.elite).length;
    const usual = Math.round(basePerYear * (1 - eliteShare));
    expect([1, 2, 3, 4].map(outside)).toEqual([usual, usual * 1.5, usual * 1.5, usual]);
  });
});
