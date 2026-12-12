/** Changes a scenario choice makes to the player's scheme. Pure; each returns a valid scheme. */
import { FUNDED_ID, POOL_ID, type Line, type Scheme } from '../sim/types';
import { addReviewer, connect, maxColumn } from './schemeEditor';

export type SchemeChange = 'swapInUnderrepresented' | 'expertsOnly' | 'lotteryFinalPick' | 'publicVote';

/** Swap the first Relevant Experts block (else the first General Scientists block) for its underrepresented twin. */
function swapInUnderrepresented(scheme: Scheme): Scheme {
  const target =
    scheme.reviewers.find((r) => r.type === 'relevantExperts') ??
    scheme.reviewers.find((r) => r.type === 'generalScientists');
  if (!target) return scheme;
  const type = target.type === 'relevantExperts' ? 'underrepRelevantExperts' : 'underrepGeneralScientists';
  return { ...scheme, reviewers: scheme.reviewers.map((r) => (r === target ? { ...r, type } : r)) };
}

/** Too many applications for experts to read: everyone, or a "Many" lottery, straight from the pool. */
const tooManyForExperts = (l: Line) => l.from === POOL_ID && l.to !== FUNDED_ID && (l.kind === 'everyone' || l.size === 'many');

/**
 * Every reviewer becomes a Relevant Expert. Experts cost too much to read every application, so a
 * "Some" lottery decides which ones they see.
 */
const expertsOnly = (scheme: Scheme): Scheme => ({
  ...scheme,
  lines: scheme.lines.map((l) => (tooManyForExperts(l) ? { ...l, kind: 'lottery', size: 'some' } : l)),
  reviewers: scheme.reviewers.map((r) => ({ ...r, type: 'relevantExperts' })),
});

/** Every Best line into Funded becomes a Lottery. */
const lotteryFinalPick = (scheme: Scheme): Scheme => ({
  ...scheme,
  lines: scheme.lines.map((l) => (l.to === FUNDED_ID && l.kind === 'best' ? { ...l, kind: 'lottery' } : l)),
});

/**
 * Members of the public score a shortlist before the final pick: a General Population block in a new
 * last column takes what used to go to Funded, as a "Many" shortlist so its scores can change the outcome, and its
 * best are funded.
 */
function publicVote(scheme: Scheme): Scheme {
  const added = addReviewer(scheme, 'generalPopulation', maxColumn(scheme) + 1);
  if (!added.ok) return scheme;
  const id = added.id!;
  const redirected: Scheme = {
    ...added.scheme,
    lines: added.scheme.lines.map((l) => (l.to === FUNDED_ID ? { ...l, to: id, size: 'many' } : l)),
  };
  const done = connect(redirected, { from: id, port: 'reviewed', to: FUNDED_ID, kind: 'best' });
  return done.ok ? done.scheme : scheme;
}

const CHANGES: Record<SchemeChange, (s: Scheme) => Scheme> = {
  swapInUnderrepresented,
  expertsOnly,
  lotteryFinalPick,
  publicVote,
};

export const changeScheme = (scheme: Scheme, change: SchemeChange): Scheme => CHANGES[change](scheme);
