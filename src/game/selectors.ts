/** Builds the view models in views.ts from GameState. Pure; no React. */
import { formatDelta, formatMoney } from '../components/format';
import { IDEAS } from '../content/ideas';
import { BOLD_NOVELTY, proposalTitle } from '../content/proposals';
import { storyScenarioById } from '../content/scenarios';
import { schemeConfig } from '../sim/config';
import { costDisplay, speedDisplay, type Fate } from '../sim/simulate';
import { gradeRun } from './grade';
import { canAffordYear, choiceCost } from './loop';
import type { GameState } from './state';
import type {
  HubView,
  IdeaCardView,
  OutcomeView,
  ResultsView,
  ReviewedProposalView,
  ScenarioView,
  StatChange,
  YearReviewView,
} from './views';
import type { ReviewedProposal, YearReview } from './yearReview';

const { totalYears } = schemeConfig.game;

const round1 = (n: number) => Math.round(n * 10) / 10;

function ideaView(id: keyof typeof IDEAS, unlocked: boolean): IdeaCardView {
  const i = IDEAS[id];
  return { id: i.id, number: i.number, title: i.title, text: i.text, unlocked };
}

export const ideaViews = (state: GameState): IdeaCardView[] =>
  (Object.keys(IDEAS) as (keyof typeof IDEAS)[]).map((id) => ideaView(id, state.ideasUnlocked.includes(id)));

export function hubView(state: GameState): HubView {
  return {
    year: state.world.year,
    totalYears,
    publicTrust: state.publicTrust,
    budget: state.budget,
    schemeYearlyCost: state.schemeCost,
    ideasFound: state.ideasUnlocked.length,
    ideasTotal: Object.keys(IDEAS).length,
    reviewerBlocks: state.scheme.reviewers.length,
    cantAfford: !canAffordYear(state),
  };
}

export function scenarioView(state: GameState): ScenarioView {
  const current = state.current;
  if (!current || !state.lastYear) throw new Error('scenarioView called with no current scenario');
  const text = storyScenarioById(current.id)!;
  const live = text.live?.(state.world);
  const choice = (i: 0 | 1) => {
    const cost = choiceCost(current, i);
    const disabled = cost > state.budget;
    return {
      letter: (i === 0 ? 'A' : 'B') as 'A' | 'B',
      label: text.choices[i].label,
      description: text.choices[i].description,
      costLabel: cost === 0 ? '$0' : cost < 0 ? `+${formatMoney(-cost)}` : `−${formatMoney(cost)}`,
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

const signed = (dollars: number) => `${dollars < 0 ? '−' : '+'}${formatMoney(Math.abs(dollars))}`;

function budgetChange(before: number, after: number, notes: (string | false)[] = []): StatChange {
  const note = notes.filter(Boolean).join(', ');
  return {
    label: 'Budget',
    detail: `${formatMoney(before)} → ${formatMoney(after)}`,
    ...(note ? { note } : {}),
    delta: before === after ? '0' : signed(after - before),
    tone: 'neutral',
  };
}

function trustChange(before: number, after: number, note: string | false): StatChange {
  return {
    label: 'Public trust',
    detail: `${before} → ${after}`,
    ...(note ? { note } : {}),
    delta: formatDelta(after - before),
    tone: tone(after - before),
  };
}

export function outcomeView(state: GameState): OutcomeView {
  const o = state.lastOutcome;
  if (!o) throw new Error('outcomeView called before any choice was made');
  const story = storyScenarioById(o.scenario.id)!;
  const text = story.outcomes[o.choice];
  return {
    year: o.year,
    totalYears,
    choiceLabel: story.choices[o.choice].label,
    stamp: text.stamp,
    headline: text.headline,
    changes: [
      trustChange(
        o.trustBefore,
        o.trustAfter,
        o.pendingDelta > 0 && `expected to reach ${Math.min(100, o.trustAfter + o.pendingDelta)} by year ${o.pendingYear}`,
      ),
      ...(o.choiceCost === 0 ? [] : [budgetChange(o.budgetBefore, o.budgetAfter)]),
    ],
    explanation: text.explanation,
    idea: o.idea ? ideaView(o.idea, true) : null,
    ideasTotal: Object.keys(IDEAS).length,
    lastScreen: state.publicTrust <= 0 || o.year >= totalYears,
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
    case 'belowBar':
      return `${scored}, below the bar`;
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
    belowBar:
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
    origin: `${p.elite ? 'Elite school' : 'Outside the elite schools'}${p.novelty >= BOLD_NOVELTY ? ' · Bold idea' : ''}`,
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
      stat('Diversity of ideas', o.diversity, o.prevDiversity),
      trustChange(o.trustBefore, o.trustAfter, o.carriedTrust !== 0 && `${formatDelta(o.carriedTrust)} from earlier choices`),
      budgetChange(o.budgetBefore, o.budgetAfter, [
        `${formatMoney(o.cost)} for reviews`,
        `${formatMoney(schemeConfig.budget.yearlyIncome)} income`,
        o.carriedBudget !== 0 && `${signed(o.carriedBudget)} from an earlier decision`,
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
  return {
    outcome: ended,
    yearsPlayed: hist.length,
    totalYears,
    grade: g.letter,
    rank: g.rank,
    trustSeries: [schemeConfig.game.startingTrust, ...state.trustHistory],
    averages: [
      { label: 'Speed', value: speedDisplay(mean(hist.map((r) => r.weeks))) },
      { label: 'Cost', value: costDisplay(mean(hist.map((r) => r.cost)), schemeConfig.budget.yearlyIncome) },
      { label: 'Quality', value: round1(mean(hist.map((r) => r.quality))) },
      { label: 'Diversity of ideas', value: round1(mean(hist.map((r) => r.diversity))) },
    ],
    ideas: ideaViews(state),
  };
}
