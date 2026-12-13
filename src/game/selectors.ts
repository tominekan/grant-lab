/** Builds the view models in views.ts from GameState. Pure; no React. */
import { formatDelta, formatMoney } from '../components/format';
import { IDEAS } from '../content/ideas';
import { BOLD_NOVELTY, proposalTitle } from '../content/proposals';
import { storyScenarioById } from '../content/scenarios';
import { schemeConfig } from '../sim/config';
import { speedDisplay, type Fate } from '../sim/simulate';
import { gradeRun } from './grade';
import { canAffordYear, choiceBreaks, choiceCost, choiceYearly } from './loop';
import type { PendingEffect } from './pending';
import { brokenPromises, clashWarning, promiseLength, promiseName, promiseRule } from './promises';
import type { GameState } from './state';
import type {
  HubView,
  IdeaCardView,
  ResultsView,
  ReviewedProposalView,
  ScenarioView,
  StatChange,
  YearReviewView,
} from './views';
import type { ReviewedProposal, YearReview } from './yearReview';

const { totalYears } = schemeConfig.game;

const signed = (dollars: number) => `${dollars < 0 ? '−' : '+'}${formatMoney(Math.abs(dollars))}`;
const round1 = (n: number) => Math.round(n * 10) / 10;

function ideaView(id: keyof typeof IDEAS, unlocked: boolean): IdeaCardView {
  const i = IDEAS[id];
  return { id: i.id, number: i.number, title: i.title, text: i.text, unlocked };
}

export const ideaViews = (state: GameState): IdeaCardView[] =>
  (Object.keys(IDEAS) as (keyof typeof IDEAS)[]).map((id) => ideaView(id, state.ideasUnlocked.includes(id)));

export function hubView(state: GameState): HubView {
  const last = state.lastOutcome;
  return {
    year: state.world.year,
    totalYears,
    publicTrust: state.publicTrust,
    trustChange: last ? last.trustAfter - last.trustBefore : 0,
    newIdea: last?.idea ? ideaView(last.idea, true) : null,
    budget: state.budget,
    schemeYearlyCost: state.schemeCost,
    ideasFound: state.ideasUnlocked.length,
    ideasTotal: Object.keys(IDEAS).length,
    reviewerBlocks: state.scheme.reviewers.length,
    cantAfford: !canAffordYear(state),
    brokenPromises: brokenPromises(state).map((p) => ({ name: promiseName(p.change), rule: promiseRule(p) })),
  };
}

export function scenarioView(state: GameState): ScenarioView {
  const current = state.current;
  if (!current || !state.lastYear) throw new Error('scenarioView called with no current scenario');
  const text = storyScenarioById(current.id)!;
  const live = text.live?.(state.world);
  const choice = (i: 0 | 1) => {
    const cost = choiceCost(current, i);
    const yearly = choiceYearly(state, current, i);
    const costs = [...(cost ? [signed(-cost)] : []), ...(yearly ? [`${signed(yearly)} a year`] : [])];
    const keep = text.effects[i].some((e) => e.kind === 'scheme') ? promiseLength(state.world.year) : undefined;
    const disabled = cost > state.budget;
    return {
      letter: (i === 0 ? 'A' : 'B') as 'A' | 'B',
      label: text.choices[i].label,
      description: text.choices[i].description,
      costs: costs.length ? costs : ['$0'],
      ...(keep ? { keep } : {}),
      warnings: choiceBreaks(state, current, i).map(clashWarning),
      disabled,
      ...(disabled ? { disabledReason: `Not enough budget (you have ${formatMoney(state.budget)})` } : {}),
    };
  };
  return {
    year: state.lastYear.year,
    totalYears,
    publicTrust: state.publicTrust,
    budget: state.budget,
    headline: live?.headline ?? text.headline,
    dek: live?.dek ?? text.dek,
    chart: live?.chart ?? null,
    prompt: live?.prompt ?? text.prompt,
    choices: [choice(0), choice(1)],
  };
}

const tone = (n: number): StatChange['tone'] => (n > 0 ? 'good' : n < 0 ? 'bad' : 'neutral');

/** What landed this year from earlier choices. Broken promises are named; everything else is added up. */
function landedNotes(landed: PendingEffect[], kind: PendingEffect['kind'], format: (n: number) => string): string[] {
  const sums = new Map<string, number>();
  for (const e of landed) {
    if (e.kind !== kind) continue;
    const cause = e.broke ? `breaking ${promiseName(e.broke)}` : 'earlier choices';
    sums.set(cause, (sums.get(cause) ?? 0) + e.delta);
  }
  return [...sums].filter(([, sum]) => sum !== 0).map(([cause, sum]) => `${format(sum)} from ${cause}`);
}

function budgetChange(before: number, after: number, notes: string[]): StatChange {
  const note = notes.join(', ');
  return {
    label: 'Budget',
    detail: `${formatMoney(before)} → ${formatMoney(after)}`,
    ...(note ? { note } : {}),
    delta: before === after ? '0' : signed(after - before),
    tone: 'neutral',
  };
}

function trustChange(before: number, after: number, notes: string[]): StatChange {
  const note = notes.join(', ');
  return {
    label: 'Public trust',
    detail: `${before} → ${after}`,
    ...(note ? { note } : {}),
    delta: formatDelta(after - before),
    tone: tone(after - before),
  };
}

const worthOf = (q: number): ReviewedProposalView['worth'] => {
  const { excellent, strong, fair } = schemeConfig.review;
  return q >= excellent ? 'Excellent' : q >= strong ? 'Strong' : q >= fair ? 'Fair' : 'Weak';
};

function missedReason(p: ReviewedProposal): string {
  const scored = p.score === null ? '' : `Scored ${p.score.toFixed(2)}`;
  switch (p.fate) {
    case 'overCapacity':
      return p.score === null ? 'Reached Funded, no grant left' : `${scored}, no grant left`;
    case 'turnedDown':
      return `${scored}, turned down`;
    case 'notPicked':
      return `${scored}, not picked`;
    default:
      return 'Never read';
  }
}

/** The main reason excellent proposals were missed, in plain language. */
function missedLesson(r: YearReview): string {
  if (r.missed === 0) return 'Nothing excellent slipped past you this year.';
  const why = (Object.entries(r.missedBy) as [Fate, number][]).sort((a, b) => b[1] - a[1])[0]![0];
  const reason: Record<Fate, string> = {
    funded: '',
    unread: `Most of the ones you missed were never read: your reviewers saw ${r.read} of ${r.applied} applications.`,
    turnedDown:
      'Most of the ones you missed were read and scored too low. Every reviewer misjudges some work, and reviewers of the same kind misjudge the same work.',
    notPicked: 'Most of the ones you missed scored well but were not picked. Several good proposals were chasing the same spot.',
    overCapacity: 'Most of the ones you missed made it to the last step, and there were no grants left.',
  };
  const from = `${r.missedOutside} of the ${r.missed} came from outside the elite schools.`;
  return `${reason[why]} ${r.missed === 1 ? '' : from}`.trim();
}

export function yearReviewView(state: GameState): YearReviewView {
  const o = state.lastYear;
  if (!o) throw new Error('yearReviewView called before any year was played');
  const r = o.review;
  const view = (p: ReviewedProposal): ReviewedProposalView => ({
    id: p.id,
    title: proposalTitle(p),
    elite: p.elite,
    bold: p.novelty >= BOLD_NOVELTY,
    worth: worthOf(p.trueQuality),
    ...(p.fate === 'funded' ? {} : { reason: missedReason(p) }),
  });
  const stat = (label: string, value: number, before: number | null): StatChange => {
    const v = Math.round(value);
    const b = before === null ? null : Math.round(before);
    return {
      label,
      detail: b === null ? `${v} out of 10` : `${b} → ${v} out of 10`,
      delta: b === null ? '' : formatDelta(v - b),
      tone: b === null ? 'neutral' : tone(v - b),
    };
  };
  return {
    year: o.year,
    totalYears,
    scheme: state.scheme,
    flow: r.flow,
    reviewedBy: r.reviewedBy,
    applied: r.applied,
    title:
      r.excellentApplied === 0
        ? 'No excellent proposals applied this year.'
        : `You funded ${r.excellentFunded} of the ${r.excellentApplied} excellent ${r.excellentApplied === 1 ? 'proposal' : 'proposals'}.`,
    lesson: r.excellentApplied === 0 ? 'You funded the best you could find.' : missedLesson(r),
    funded: r.funded.map(view),
    missed: r.topMissed.map(view),
    moreMissed: r.missed - r.topMissed.length,
    stats: [
      stat('Quality', o.quality, o.prevQuality),
      stat('Diversity', o.diversity, o.prevDiversity),
      trustChange(o.trustBefore, o.trustAfter, landedNotes(o.landed, 'trust', formatDelta)),
      budgetChange(o.budgetBefore, o.budgetAfter, [
        `${signed(-o.cost)} for reviews`,
        `${signed(schemeConfig.budget.yearlyIncome)} income`,
        ...landedNotes(o.landed, 'budget', signed),
      ]),
    ],
    gameOver: state.publicTrust <= 0,
  };
}

export function resultsView(state: GameState): ResultsView {
  const ended = state.ended ?? (state.publicTrust > 0 ? 'won' : 'lost');
  const run = { history: state.world.history, trustHistory: state.trustHistory, ended };
  const g = gradeRun(run);
  const hist = state.world.history;
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const outOfTen = (label: string, n: number) => ({ label, value: `${round1(n)}`, unit: 'out of 10' });
  return {
    outcome: ended,
    yearsPlayed: hist.length,
    totalYears,
    grade: g.letter,
    rank: g.rank,
    trustSeries: [schemeConfig.game.startingTrust, ...state.trustHistory],
    averages: [
      outOfTen('Speed', speedDisplay(mean(hist.map((r) => r.weeks)))),
      { label: 'Cost', value: formatMoney(mean(hist.map((r) => r.cost))), unit: 'a year' },
      outOfTen('Quality', mean(hist.map((r) => r.quality))),
      outOfTen('Diversity', mean(hist.map((r) => r.diversity))),
    ],
    ideas: ideaViews(state),
  };
}
