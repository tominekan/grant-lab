/**
 * Promises about the scheme. A choice that changes the scheme is a promise to keep it that way for a
 * few years; undoing it costs trust, or the money that came with it. Pure TypeScript, no React.
 */
import { formatMoney } from '../components/format';
import { schemeConfig } from '../sim/config';
import { FUNDED_ID, type Scheme } from '../sim/types';
import type { PendingEffect } from './pending';
import { changeScheme, type SchemeChange } from './schemeChanges';
import { lineHasSize } from './schemeEditor';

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
  promisesKept: number;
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
  sureThings: (s) => s.grantSlots <= story.changes.sureThingsGrants,
  fewBigGrants: (s) => s.grantSlots <= story.changes.fewGrants,
  manySmallGrants: (s) => s.grantSlots >= story.changes.manyGrants,
  longerShortlist: (s) => s.lines.every((l) => !lineHasSize(l) || l.size !== 'few'),
  // With no reviewers, nobody is turned down.
  fundSomeTurnedDown: (s) =>
    s.reviewers.length === 0 || s.lines.some((l) => l.port === 'turnedDown' && l.to === FUNDED_ID && l.kind === 'lottery'),
  outsideCheck: (s) => s.reviewers.some((r) => r.type === 'generalScientists' && leadsToFunded(s, r.id)),
};

export const keepsPromise = (scheme: Scheme, change: SchemeChange): boolean => KEPT[change](scheme);

export const brokenPromises = (s: Pick<Slice, 'scheme' | 'promises'>): SchemePromise[] =>
  s.promises.filter((p) => !keepsPromise(s.scheme, p.change));

/** What the player agreed to, to follow "breaking" or "breaks". */
const NAMES: Record<SchemeChange, string> = {
  expertsOnly: 'your deal with the donor',
  fewBigGrants: 'your deal with the senator',
  sureThings: 'your deal with lawmakers',
  lotteryFinalPick: 'your promise to draw lots',
  publicVote: 'your promise to give the public a vote',
  manySmallGrants: 'your promise to fund many small studies',
  longerShortlist: 'your promise to send on a longer list',
  fundSomeTurnedDown: 'your promise to fund a few you turned down',
  outsideCheck: 'your promise to have outsiders check for harm',
  swapInUnderrepresented: 'your promise to bring in reviewers from other schools',
};

export const promiseName = (change: SchemeChange): string => NAMES[change];

/** The hub's warning: what the scheme must look like, and until when. */
export function promiseRule(p: SchemePromise): string {
  const until = `until the end of year ${p.until}`;
  switch (p.change) {
    case 'expertsOnly':
      return `Every reviewer has to be Relevant Experts ${until}, or the donor takes back the ${formatMoney(p.gift)}.`;
    case 'lotteryFinalPick':
      return `Every line into Funded has to be a Lottery ${until}.`;
    case 'publicVote':
      return `Every line into Funded has to come from a General Population block ${until}.`;
    case 'swapInUnderrepresented':
      return `At least one underrepresented block has to lead to Funded ${until}.`;
    case 'sureThings':
      return `You can give at most ${story.changes.sureThingsGrants} grants a year ${until}, or lawmakers cut your budget by ${formatMoney(-story.promises.sureThingsCut[0])} a year for two years.`;
    case 'fewBigGrants':
      return `You can give at most ${story.changes.fewGrants} grants a year ${until}, or the senator stops the extra money.`;
    case 'manySmallGrants':
      return `You have to give at least ${story.changes.manyGrants} grants a year ${until}.`;
    case 'longerShortlist':
      return `No line can be set to Few ${until}.`;
    case 'fundSomeTurnedDown':
      return `A Lottery line has to go from Turned down to Funded ${until}.`;
    case 'outsideCheck':
      return `A General Scientists block has to lead to Funded ${until}.`;
  }
}

/** Shown on a choice that can't be made without breaking an earlier promise. */
export const clashWarning = (p: SchemePromise): string =>
  `Breaks ${promiseName(p.change)}${p.gift ? `, who takes back the ${formatMoney(p.gift)}` : ''}.`;

/** The last year of a promise made now. `year` is the first one it covers. */
const promiseUntil = (year: number) => Math.min(game.totalYears, year + story.promises.years - 1);

/** Shown on a choice that changes the scheme. Nothing once there are no more reviews to run. */
export function promiseLength(year: number): string | undefined {
  const years = promiseUntil(year) - year + 1;
  if (years < 1) return undefined;
  return years === 1 ? 'You have to keep this change for a year.' : 'You have to keep this change for two years.';
}

/** The order promises are put back in: the ones that add a step first, then the ones about lines and grants. */
const RESTORE: SchemeChange[] = [
  'outsideCheck', 'publicVote', 'longerShortlist', 'fundSomeTurnedDown', 'lotteryFinalPick',
  'sureThings', 'manySmallGrants', 'fewBigGrants',
];

/**
 * A news choice's change to the scheme. Where it would undo an earlier promise only by accident
 * (say, a new last step replacing the lottery or the public vote), that promise is put back on top.
 * A promise that can't live with the new change (say, at least 10 grants against at most 5) stays broken.
 */
export function changeKeepingPromises(scheme: Scheme, change: SchemeChange, promises: SchemePromise[]): Scheme {
  let next = changeScheme(scheme, change);
  for (const c of RESTORE) {
    if (!promises.some((p) => p.change === c) || keepsPromise(next, c)) continue;
    const restored = changeScheme(next, c);
    if (keepsPromise(restored, change) || !keepsPromise(next, change)) next = restored;
  }
  return next;
}

/** The punishment, once: gains still to come are lost, and the losses start with the coming year. */
function punish<S extends Slice>(s: S, p: SchemePromise): S {
  const losses: readonly number[] = story.promises.breakTrust[p.change];
  const cuts = p.change === 'sureThings' ? story.promises.sureThingsCut : p.gift ? [-p.gift] : [];
  const { year } = s.world;
  return {
    ...s,
    promises: s.promises.filter((x) => x !== p),
    dodges: s.dodges + (losses.length ? 1 : 0),
    pending: [
      ...s.pending.filter((e) => !(e.promise === p.change && e.delta > 0)),
      ...losses.map((delta, i) => ({ year: year + i, kind: 'trust' as const, delta: Math.round(delta * dodgeScale(s.dodges)), broke: p.change })),
      ...cuts.map((delta, i) => ({ year: year + i, kind: 'budget' as const, delta, broke: p.change })),
    ],
  };
}

const punishBroken = <S extends Slice>(s: S): S => brokenPromises(s).reduce(punish<S>, s);

/** A news choice changes the scheme: earlier promises it can't keep are broken, and it becomes one itself. */
export function makePromise<S extends Slice>(s: S, change: SchemeChange, gift: number): S {
  const changed = punishBroken({ ...s, scheme: changeKeepingPromises(s.scheme, change, s.promises) });
  const until = promiseUntil(s.world.year);
  return { ...changed, promises: [...changed.promises, { change, until, gift }] };
}

/** Start of year, before the reviews run: punish what the scheme breaks, and let go of promises in their last year. */
export function settlePromises<S extends Slice>(s: S): S {
  const settled = punishBroken(s);
  const over = settled.promises.filter((p) => p.until <= s.world.year);
  return {
    ...settled,
    promises: settled.promises.filter((p) => !over.includes(p)),
    // Keeping to a donor's or a politician's terms earns no credit with the public.
    promisesKept: settled.promisesKept + over.filter((p) => story.promises.breakTrust[p.change].length > 0).length,
  };
}
