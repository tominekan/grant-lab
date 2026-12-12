/** Changes a scenario choice makes to the player's scheme. Pure; each returns a valid scheme. */
import type { ReviewerType } from '../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type LineSize, type Scheme } from '../sim/types';
import { addReviewer, connect, maxColumn } from './schemeEditor';

export type SchemeChange = 'swapInUnderrepresented' | 'expertsOnly' | 'lotteryFinalPick' | 'publicVote';

/**
 * A new reviewer in its own last column scores what used to go to Funded, and its best are funded.
 * It reads a shortlist of `size`, never everyone.
 */
function addFinalReviewer(scheme: Scheme, type: ReviewerType, size: LineSize): Scheme {
  const added = addReviewer(scheme, type, maxColumn(scheme) + 1);
  if (!added.ok) return scheme;
  const id = added.id!;
  const shortlist = (l: Line): Line => ({
    ...l,
    to: id,
    size,
    kind: l.kind !== 'everyone' ? l.kind : l.from === POOL_ID ? 'lottery' : 'best',
  });
  const redirected: Scheme = {
    ...added.scheme,
    lines: added.scheme.lines.map((l) => (l.to === FUNDED_ID ? shortlist(l) : l)),
  };
  const done = connect(redirected, { from: id, port: 'passed', to: FUNDED_ID, kind: 'best' });
  return done.ok ? done.scheme : scheme;
}

/**
 * Swap the first Relevant Experts block (else the first General Scientists block) for its
 * underrepresented twin. With neither on the board, underrepresented reviewers join as a last step,
 * of a kind the scheme doesn't have yet if there is one.
 */
function swapInUnderrepresented(scheme: Scheme): Scheme {
  const has = (type: ReviewerType) => scheme.reviewers.find((r) => r.type === type);
  const target = has('relevantExperts') ?? has('generalScientists');
  if (!target) {
    const twice = has('underrepRelevantExperts') && !has('underrepGeneralScientists');
    return addFinalReviewer(scheme, twice ? 'underrepGeneralScientists' : 'underrepRelevantExperts', 'few');
  }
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

/** Every line into Funded becomes a Lottery. */
const lotteryFinalPick = (scheme: Scheme): Scheme => ({
  ...scheme,
  lines: scheme.lines.map((l) => (l.to === FUNDED_ID ? { ...l, kind: 'lottery' } : l)),
});

/** Members of the public score a shortlist before the final pick, long enough for their scores to change it. */
const publicVote = (scheme: Scheme): Scheme => addFinalReviewer(scheme, 'generalPopulation', 'many');

const CHANGES: Record<SchemeChange, (s: Scheme) => Scheme> = {
  swapInUnderrepresented,
  expertsOnly,
  lotteryFinalPick,
  publicVote,
};

export const changeScheme = (scheme: Scheme, change: SchemeChange): Scheme => CHANGES[change](scheme);
