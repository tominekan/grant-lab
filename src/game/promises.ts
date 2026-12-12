/**
 * Promises about the scheme. A choice that changes the scheme is a promise to keep it that way for a
 * few years; undoing it costs trust, or the donor's money. Pure TypeScript, no React.
 */
import { formatMoney } from '../components/format';
import { schemeConfig } from '../sim/config';
import { FUNDED_ID, type Scheme } from '../sim/types';
import type { PendingEffect } from './pending';
import { changeScheme, type SchemeChange } from './schemeChanges';

const { story, game } = schemeConfig;

export interface SchemePromise {
  change: SchemeChange;
  /** The last year whose reviews it covers. */
  until: number;
  /** Money that came with it, taken back if it is broken. */
  gift: number;
}

interface Slice {
  world: { year: number };
  scheme: Scheme;
  pending: PendingEffect[];
  promises: SchemePromise[];
  dodges: number;
}

/** People remember a pattern: each earlier dodge makes the next one's losses bigger. */
export const dodgeScale = (dodges: number) => 1 + story.dodgeEscalation * dodges;

const leadsToFunded = (s: Scheme, id: string): boolean =>
  id === FUNDED_ID || s.lines.some((l) => l.from === id && leadsToFunded(s, l.to));

const KEPT: Record<SchemeChange, (s: Scheme) => boolean> = {
  expertsOnly: (s) => s.reviewers.every((r) => r.type === 'relevantExperts'),
  lotteryFinalPick: (s) => s.lines.every((l) => l.to !== FUNDED_ID || l.kind === 'lottery'),
  publicVote: (s) => {
    const isPublic = (id: string) => s.reviewers.some((r) => r.id === id && r.type === 'generalPopulation');
    return s.lines.every((l) => l.to !== FUNDED_ID || isPublic(l.from));
  },
  swapInUnderrepresented: (s) => s.reviewers.some((r) => r.type.startsWith('underrep') && leadsToFunded(s, r.id)),
};

export const keepsPromise = (scheme: Scheme, change: SchemeChange): boolean => KEPT[change](scheme);

export const brokenPromises = (s: Pick<Slice, 'scheme' | 'promises'>): SchemePromise[] =>
  s.promises.filter((p) => !keepsPromise(s.scheme, p.change));

/** The hub's warning: what the scheme must look like, and until when. */
export function promiseRule(p: SchemePromise): string {
  const until = `until the end of year ${p.until}`;
  switch (p.change) {
    case 'expertsOnly':
      return `Every reviewer must be Relevant Experts ${until}, or the donor takes back the ${formatMoney(p.gift)}.`;
    case 'lotteryFinalPick':
      return `Every line into Funded must be a Lottery ${until}.`;
    case 'publicVote':
      return `Every line into Funded must come from a General Population block ${until}.`;
    case 'swapInUnderrepresented':
      return `At least one underrepresented block must lead to Funded ${until}.`;
  }
}

/** Shown on a choice that can't be made without breaking an earlier promise. */
export function clashWarning(p: SchemePromise): string {
  switch (p.change) {
    case 'expertsOnly':
      return `Breaks your deal with the billionaire, who takes back the ${formatMoney(p.gift)}.`;
    case 'lotteryFinalPick':
      return 'Breaks your promise to draw lots for the last step.';
    case 'publicVote':
      return 'Breaks your promise to give the public a vote.';
    case 'swapInUnderrepresented':
      return 'Breaks your promise to bring in reviewers from other schools.';
  }
}

/**
 * A news choice's change to the scheme. Where it would undo an earlier promise only by accident
 * (a new last step replacing the lottery or the public vote), that promise is put back on top.
 */
export function changeKeepingPromises(scheme: Scheme, change: SchemeChange, promises: SchemePromise[]): Scheme {
  let next = changeScheme(scheme, change);
  // Experts only leaves no room for the public. The lottery goes last: the vote adds a last step.
  if (change === 'expertsOnly') return next;
  for (const c of ['publicVote', 'lotteryFinalPick'] as const)
    if (promises.some((p) => p.change === c) && !keepsPromise(next, c)) next = changeScheme(next, c);
  return next;
}

/** The punishment, once: gains still to come are lost, and the losses start with the coming year. */
function punish<S extends Slice>(s: S, p: SchemePromise): S {
  const losses = story.promises.breakTrust[p.change];
  const { year } = s.world;
  return {
    ...s,
    promises: s.promises.filter((x) => x !== p),
    dodges: s.dodges + (losses.length ? 1 : 0),
    pending: [
      ...s.pending.filter((e) => !(e.promise === p.change && e.delta > 0)),
      ...losses.map((delta, i) => ({ year: year + i, kind: 'trust' as const, delta: Math.round(delta * dodgeScale(s.dodges)) })),
      ...(p.gift ? [{ year, kind: 'budget' as const, delta: -p.gift }] : []),
    ],
  };
}

const punishBroken = <S extends Slice>(s: S): S => brokenPromises(s).reduce(punish<S>, s);

/** A news choice changes the scheme: earlier promises it can't keep are broken, and it becomes one itself. */
export function makePromise<S extends Slice>(s: S, change: SchemeChange, gift: number): S {
  const changed = punishBroken({ ...s, scheme: changeKeepingPromises(s.scheme, change, s.promises) });
  const until = Math.min(game.totalYears, s.world.year + story.promises.years - 1);
  return { ...changed, promises: [...changed.promises, { change, until, gift }] };
}

/** Start of year, before the reviews run: punish what the scheme breaks, and let go of promises in their last year. */
export function settlePromises<S extends Slice>(s: S): S {
  const settled = punishBroken(s);
  return { ...settled, promises: settled.promises.filter((p) => p.until > s.world.year) };
}
