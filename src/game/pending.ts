import type { SchemeChange } from './schemeChanges';

/** An effect of an earlier choice that lands at the start of a later year. Budget is money added (or, if negative, taken). */
export interface PendingEffect {
  year: number;
  kind: 'trust' | 'budget';
  delta: number;
  /** The promise it came with. Breaking that promise cancels its gains. */
  promise?: SchemeChange;
  /** The promise this is the punishment for breaking. */
  broke?: SchemeChange;
}

interface Slice {
  world: { year: number };
  publicTrust: number;
  budget: number;
  pending: PendingEffect[];
}

/** Start of year of year: apply the delayed effects that are due, and say what each one really changed (trust stops at 0 and 100). */
export function applyPendingEffects<S extends Slice>(s: S): { state: S; landed: PendingEffect[] } {
  const due = s.pending.filter((p) => p.year === s.world.year);
  const state: S = { ...s, pending: s.pending.filter((p) => !due.includes(p)) };
  const landed = due.map((p) => {
    const key = p.kind === 'trust' ? 'publicTrust' : 'budget';
    const before = state[key];
    const after = before + p.delta;
    state[key] = p.kind === 'trust' ? Math.min(100, Math.max(0, after)) : after;
    return { ...p, delta: state[key] - before };
  });
  return { state, landed };
}
