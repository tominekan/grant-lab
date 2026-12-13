/** Changes a scenario choice makes to the player's scheme. Pure; each returns a valid scheme. */
import { schemeConfig, type ReviewerType } from '../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type LineSize, type Scheme } from '../sim/types';
import { addReviewer, connect, lineHasSize, maxColumn } from './schemeEditor';

export type SchemeChange =
  | 'swapInUnderrepresented'
  | 'expertsOnly'
  | 'lotteryFinalPick'
  | 'publicVote'
  | 'raiseBar'
  | 'sureThings'
  | 'fewBigGrants'
  | 'manySmallGrants'
  | 'longerShortlist'
  | 'fundSomeTurnedDown'
  | 'outsideCheck';

const C = schemeConfig.story.changes;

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

/** The block whose scores decide the grants, if it is a public vote (the public scoring a shortlist). */
function publicVoteBlock(scheme: Scheme) {
  const last = new Set(scheme.lines.filter((l) => l.to === FUNDED_ID).map((l) => l.from));
  const only = last.size === 1 ? scheme.reviewers.find((r) => last.has(r.id)) : undefined;
  const readsPool = scheme.lines.some((l) => l.from === POOL_ID && l.to === only?.id);
  return only?.type === 'generalPopulation' && !readsPool ? only : undefined;
}

/**
 * General Scientists, from outside the field, look over the finalists. If the public has the final
 * vote they come just before it, so the public keeps the last word.
 */
function outsideCheck(scheme: Scheme): Scheme {
  const vote = publicVoteBlock(scheme);
  if (!vote) return addFinalReviewer(scheme, 'generalScientists', 'few');
  const added = addReviewer(scheme, 'generalScientists', vote.column, true);
  if (!added.ok) return scheme;
  const id = added.id!;
  const redirected: Scheme = {
    ...added.scheme,
    lines: added.scheme.lines.map((l) =>
      l.to === vote.id ? { ...l, to: id, size: 'few', kind: l.kind === 'everyone' ? 'best' : l.kind } : l,
    ),
  };
  const done = connect(redirected, { from: id, port: 'passed', to: vote.id, kind: 'everyone' });
  return done.ok ? done.scheme : scheme;
}

/** Every block whose Passed output goes to Funded has at least this quality bar. */
const raiseBarTo =
  (bar: number) =>
  (scheme: Scheme): Scheme => ({
    ...scheme,
    reviewers: scheme.reviewers.map((r) =>
      r.bar < bar && scheme.lines.some((l) => l.from === r.id && l.port === 'passed' && l.to === FUNDED_ID) ? { ...r, bar } : r,
    ),
  });

/** Every Few line becomes Some. */
const longerShortlist = (scheme: Scheme): Scheme => ({
  ...scheme,
  lines: scheme.lines.map((l) => (lineHasSize(l) && l.size === 'few' ? { ...l, size: 'some' } : l)),
});

/** A Lottery among the proposals the last block turned down shares the grants. */
function fundSomeTurnedDown(scheme: Scheme): Scheme {
  const last = scheme.lines.find((l) => l.to === FUNDED_ID && l.from !== POOL_ID)?.from;
  if (!last) return scheme;
  const existing = scheme.lines.find((l) => l.from === last && l.port === 'turnedDown' && l.to === FUNDED_ID);
  if (existing) return { ...scheme, lines: scheme.lines.map((l) => (l === existing ? { ...l, kind: 'lottery' } : l)) };
  const done = connect(scheme, { from: last, port: 'turnedDown', to: FUNDED_ID, kind: 'lottery' });
  return done.ok ? done.scheme : scheme;
}

const CHANGES: Record<SchemeChange, (s: Scheme) => Scheme> = {
  swapInUnderrepresented,
  expertsOnly,
  lotteryFinalPick,
  publicVote,
  raiseBar: raiseBarTo(C.raisedBar),
  sureThings: raiseBarTo(C.sureThingsBar),
  fewBigGrants: (s) => ({ ...s, grantSlots: Math.min(s.grantSlots, C.fewGrants) }),
  manySmallGrants: (s) => ({ ...s, grantSlots: Math.max(s.grantSlots, C.manyGrants) }),
  longerShortlist,
  fundSomeTurnedDown,
  outsideCheck,
};

export const changeScheme = (scheme: Scheme, change: SchemeChange): Scheme => CHANGES[change](scheme);
