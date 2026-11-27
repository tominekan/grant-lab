import { describe, expect, it } from 'vitest';
import { makeRng } from './rng';
import { clampScheme, DEFAULT_SCHEME, POOL_SIZE } from './scheme';

describe('makeRng', () => {
  it('replays the same sequence for the same seed', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('clampScheme', () => {
  it('keeps each k at or below the number coming in', () => {
    const scheme = structuredClone(DEFAULT_SCHEME);
    scheme.stages[0].ruleIn.k = 999;
    scheme.stages[1].ruleIn.k = 500;
    scheme.fundRule.k = 300;
    const out = clampScheme(scheme);
    expect(out.stages[0].ruleIn.k).toBe(POOL_SIZE);
    expect(out.stages[1].ruleIn.k).toBe(POOL_SIZE);
    expect(out.fundRule.k).toBe(POOL_SIZE);

    scheme.stages[0].ruleIn.k = 30;
    expect(clampScheme(scheme).fundRule.k).toBe(30);
  });
});
