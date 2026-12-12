/** Effects of earlier choices that land at the start of a later year. */
export type PendingEffect =
  | { year: number; kind: 'trust'; delta: number }
  /** Money added (or, if negative, taken). */
  | { year: number; kind: 'budget'; delta: number };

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
