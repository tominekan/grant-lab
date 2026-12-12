import type { SchemeChange } from './schemeChanges';

/** An effect of an earlier choice that lands at the start of a later year. Budget is money added (or, if negative, taken). */
export interface PendingEffect {
  year: number;
  kind: 'trust' | 'budget';
  delta: number;
  /** The promise it came with. Breaking that promise cancels its gains. */
  promise?: SchemeChange;
}

interface Slice {
  world: { year: number };
  publicTrust: number;
  budget: number;
  pending: PendingEffect[];
}

/** Start of year: apply the delayed effects that are due. */
export function applyPendingEffects<S extends Slice>(s: S): S {
  const due = s.pending.filter((p) => p.year === s.world.year);
  const next: S = { ...s, pending: s.pending.filter((p) => !due.includes(p)) };
  for (const p of due) {
    if (p.kind === 'trust') next.publicTrust = Math.min(100, Math.max(0, next.publicTrust + p.delta));
    else next.budget += p.delta;
  }
  return next;
}
