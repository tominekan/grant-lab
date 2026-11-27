import type { Scheme } from './types';

export const POOL_SIZE = 200;

/**
 * Clamp every k so it never exceeds the number of proposals coming in.
 * Returns a new scheme; the −/+ controls should call this after each change.
 */
export function clampScheme(scheme: Scheme): Scheme {
  let incoming = POOL_SIZE;
  const stages = scheme.stages.map((stage) => {
    const k = Math.max(1, Math.min(stage.ruleIn.k, incoming));
    incoming = k;
    return { ...stage, ruleIn: { ...stage.ruleIn, k } };
  });
  const fundK = Math.max(1, Math.min(scheme.fundRule.k, incoming));
  return { ...scheme, stages, fundRule: { ...scheme.fundRule, k: fundK } };
}

export const DEFAULT_SCHEME: Scheme = {
  source: 'applicationPool',
  stages: [
    {
      id: 'stage-1',
      ruleIn: { kind: 'random', k: 60 },
      reviewers: [{ type: 'scienceExperts', count: 3 }],
      sideLinks: [],
    },
    {
      id: 'stage-2',
      ruleIn: { kind: 'top', k: 25 },
      reviewers: [{ type: 'reviewCommittee', count: 7 }],
      sideLinks: [],
    },
  ],
  fundRule: { kind: 'top', k: 10 },
};
