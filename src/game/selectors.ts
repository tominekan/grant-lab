/** Builds the view models in views.ts from GameState. Pure; no React. */
import { formatDelta, formatMoney } from '../components/format';
import { IDEAS } from '../content/ideas';
import { BOLD_NOVELTY, proposalTitle } from '../content/proposals';
import { LIMBO_TEXT, storyScenarioById, storyScenarioFor, type OutcomeText, type ScenarioText } from '../content/scenarios';
import { schemeConfig, type ReviewerType } from '../sim/config';
import { costDisplay, speedDisplay, type Fate } from '../sim/simulate';
import { gradeRun } from './grade';
import { LIMBO_SCENARIOS, nextLimboScenario, poolShareSeries } from './limboScenarios';
import { canAffordYear, choiceCost } from './loop';
import type { GameState } from './state';
import type {
  ChartSpec,
  HubView,
  IdeaCardView,
  NewsItem,
  OutcomeView,
  ResultsView,
  ReviewedProposalView,
  ReviewerTypeView,
  ScenarioView,
  StatChange,
  YearReviewView,
} from './views';
import type { ReviewedProposal, YearReview } from './yearReview';

const { totalYears } = schemeConfig.game;

const round1 = (n: number) => Math.round(n * 10) / 10;
const QUIET = 'A quiet year, as far as anyone knows.';

function ideaView(id: keyof typeof IDEAS, unlocked: boolean): IdeaCardView {
  const i = IDEAS[id];
  return { id: i.id, number: i.number, title: i.title, text: i.text, unlocked };
}

export const ideaViews = (state: GameState): IdeaCardView[] =>
  (Object.keys(IDEAS) as (keyof typeof IDEAS)[]).map((id) => ideaView(id, state.ideasUnlocked.includes(id)));

export function reviewerTypeViews(state: GameState): ReviewerTypeView[] {
  return (Object.keys(schemeConfig.blocks) as ReviewerType[]).map((type) => {
    const b: { label: string; C: number; S: number; Q: number; D: number; tooltip?: string } = schemeConfig.blocks[type];
    return {
      type,
      label: b.label,
      C: b.C,
      S: b.S,
      Q: b.Q,
      D: b.D,
      tooltip: b.tooltip,
      inScheme: state.scheme.reviewers.filter((r) => r.type === type).length,
    };
  });
}

export const newsItems = (state: GameState): NewsItem[] => state.news;

/** The text of the scenario scheduled for the hub's "Up next" teaser, if any. */
function upcomingText(state: GameState): ScenarioText | null {
  const limbo = nextLimboScenario(state);
  if (limbo) return LIMBO_TEXT[limbo.id];
  return storyScenarioFor(state.world, state.firedScenarios, state.seed) ?? null;
}

export function hubView(state: GameState): HubView {
  const last = state.world.history[state.world.history.length - 1];
  const lastNews = state.news[state.news.length - 1];
  let lastYearSummary: string | null = null;
  if (last) {
    lastYearSummary = `${last.funded} ${last.funded === 1 ? 'grant' : 'grants'} funded. Quality ${Math.round(last.quality)} of 10, diversity ${Math.round(last.diversity)} of 10.`;
    if (lastNews) lastYearSummary += ` The Ledger: “${lastNews.headline}.”`;
  }
  return {
    year: state.world.year,
    totalYears,
    publicTrust: state.publicTrust,
    budget: state.budget,
    schemeYearlyCost: state.schemeCost,
    grantsFunded: state.grantsFunded,
    ideasFound: state.ideasUnlocked.length,
    ideasTotal: Object.keys(IDEAS).length,
    backlog: state.world.backlog.length,
    reviewerBlocks: state.scheme.reviewers.length,
    lastYearSummary,
    upNext: upcomingText(state)?.teaser ?? QUIET,
    cantAfford: !canAffordYear(state),
  };
}

function poolShareChart(state: GameState): ChartSpec {
  return {
    kind: 'line',
    title: 'SHARE OF APPLICANTS FROM OUTSIDE THE TOP SCHOOLS',
    points: poolShareSeries(state.world).map((p) => ({ x: p.year, y: p.share })),
    yFormat: 'percent',
  };
}

export function scenarioView(state: GameState): ScenarioView {
  const current = state.current;
  if (!current) throw new Error('scenarioView called with no current scenario');
  let text: ScenarioText;
  let headline: string;
  let dek: string;
  let chart: ChartSpec | null;
  if (current.source === 'story') {
    const story = storyScenarioById(current.id)!;
    const live = story.live?.(state.world);
    text = { ...story, prompt: live?.prompt ?? story.prompt };
    headline = live?.headline ?? story.headline;
    dek = live?.dek ?? story.dek;
    chart = live?.chart ?? null;
  } else {
    const limbo = LIMBO_SCENARIOS.find((s) => s.id === current.id)!;
    text = LIMBO_TEXT[current.id];
    headline = limbo.headline;
    dek = limbo.clipping;
    chart = limbo.showPoolShareChart ? poolShareChart(state) : null;
  }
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
    year: state.world.year,
    totalYears,
    publicTrust: state.publicTrust,
    budget: state.budget,
    section: text.section,
    headline,
    dek,
    chart,
    kicker: text.kicker,
    prompt: text.prompt,
    choices: [choice(0), choice(1)],
  };
}

const tone = (n: number): StatChange['tone'] => (n > 0 ? 'good' : n < 0 ? 'bad' : 'neutral');

/** Plain-language lesson for a year with no scenario, picked from how it went. */
function quietExplanation(quality: number, diversity: number, backlog: number): string {
  if (backlog >= schemeConfig.scenarios.stuckBacklog / 2)
    return 'Many proposals were sent back to try again. Feedback can help good work get through, but every proposal waiting in limbo is a person waiting, and some will give up before an answer comes.';
  if (diversity <= 4)
    return 'The grants went mostly to applicants who look like your reviewers. Nobody has noticed yet. Reviewers who share a background share blind spots, and patterns like this tend to make the news eventually.';
  if (quality >= 7)
    return 'Careful review found strong work. A scheme that picks well earns trust slowly, a few points at a time, with no scenario needed.';
  if (quality <= 4)
    return 'Your reviewers had a hard time telling strong proposals from weak ones. A cheap or noisy review mostly funds luck, and over the years the public can tell.';
  return 'Nothing dramatic happened. The scheme you built keeps doing what it does, for better or worse, and the small differences add up year after year.';
}

export function outcomeView(state: GameState): OutcomeView {
  const o = state.lastOutcome;
  if (!o) throw new Error('outcomeView called before any year was played');
  let text: OutcomeText | null = null;
  let choiceLabel = 'A quiet year';
  if (o.scenario && o.choice !== null) {
    if (o.scenario.source === 'story') {
      const story = storyScenarioById(o.scenario.id)!;
      text = story.outcomes[o.choice];
      choiceLabel = story.choices[o.choice].label;
    } else {
      text = LIMBO_TEXT[o.scenario.id].outcomes[o.choice];
      choiceLabel = LIMBO_TEXT[o.scenario.id].choices[o.choice].label;
    }
  }
  const lastNews = state.news[state.news.length - 1];
  const trustDelta = o.trustAfter - o.trustBefore;
  const budgetDelta = o.budgetAfter - o.budgetBefore;

  const budgetNotes = [
    o.carriedBudget !== 0 && `${o.carriedBudget > 0 ? '+' : '−'}${formatMoney(Math.abs(o.carriedBudget))} from an earlier decision`,
    o.choiceCost > 0 && `${formatMoney(o.choiceCost)} for your choice`,
    o.choiceCost < 0 && `${formatMoney(-o.choiceCost)} received`,
    `${formatMoney(o.cost)} for reviews`,
    `${formatMoney(schemeConfig.budget.yearlyIncome)} income`,
  ].filter(Boolean);
  const trustNotes = [
    o.carriedTrust !== 0 && `${formatDelta(o.carriedTrust)} from earlier choices`,
    o.pendingDelta > 0 && o.pendingYear !== null && `expected to reach ${Math.min(100, o.trustAfter + o.pendingDelta)} by year ${o.pendingYear}`,
  ].filter(Boolean);

  const changes: StatChange[] = [
    {
      label: 'Budget',
      detail: `${formatMoney(o.budgetBefore)} → ${formatMoney(o.budgetAfter)}`,
      note: budgetNotes.join(', '),
      delta: budgetDelta === 0 ? '0' : `${budgetDelta > 0 ? '+' : '−'}${Math.abs(Math.round(budgetDelta / 100) / 10)}k`,
      tone: 'neutral',
    },
    {
      label: 'Public trust',
      detail: `${o.trustBefore} → ${o.trustAfter}${o.pendingDelta > 0 ? ' now' : ''}`,
      ...(trustNotes.length ? { note: trustNotes.join('; ') } : {}),
      delta: formatDelta(trustDelta),
      tone: tone(trustDelta),
    },
  ];

  const idea = o.idea ? ideaView(o.idea, true) : null;
  const gameOver = state.publicTrust <= 0;
  const lastYear = o.year >= totalYears;
  const nextUp = gameOver
    ? 'The public has stopped trusting the foundation. It closes.'
    : `Next: see who your scheme funded this year.${!lastYear && text?.nextNote ? ` ${text.nextNote}` : ''}`;

  return {
    year: o.year,
    totalYears,
    choiceLetter: o.choice === null ? null : o.choice === 0 ? 'A' : 'B',
    choiceLabel,
    stamp: text?.stamp ?? { text: 'FILED', tone: 'navy' },
    title: text?.title ?? 'A quiet year.',
    headline: text?.headline ?? lastNews?.headline ?? 'Fund announces new grants',
    changes,
    explanation: text?.explanation ?? quietExplanation(o.quality, o.diversity, o.backlog),
    idea,
    ideasTotal: Object.keys(IDEAS).length,
    nextUp,
    gameOver,
  };
}

const worthOf = (q: number): ReviewedProposalView['worth'] => {
  const { excellent, strong, fair } = schemeConfig.review;
  return q >= excellent ? 'Excellent' : q >= strong ? 'Strong' : q >= fair ? 'Fair' : 'Weak';
};

function missedReason(p: ReviewedProposal): string {
  const scored = p.score === null ? '' : `Scored ${p.score.toFixed(2)}`;
  switch (p.fate) {
    case 'waiting':
      return `${scored}, sent back to try again`;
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
  if (r.missed === 0) return 'Nothing excellent slipped past you this year. That is rare, and it takes some luck.';
  const why = (Object.entries(r.missedBy) as [Fate, number][]).sort((a, b) => b[1] - a[1])[0]![0];
  const reason: Record<Fate, string> = {
    funded: '',
    unread: `Most of the ones you missed were never read: your reviewers saw ${r.read} of ${r.applied} applications.`,
    belowBar:
      'Most of the ones you missed were read and scored too low. Every reviewer misjudges some work, and reviewers of the same kind misjudge the same work.',
    notPicked: 'Most of the ones you missed scored well but were not picked. Several good proposals were chasing the same spot.',
    overCapacity: 'Most of the ones you missed made it to the last step, and there were no grants left.',
    waiting: 'Most of the ones you missed were sent back to try again. Some will give up before next year.',
  };
  const from = `${r.missedOutside} of the ${r.missed} came from outside the elite schools.`;
  return `${reason[why]} ${r.missed === 1 ? '' : from}`.trim();
}

export function yearReviewView(state: GameState): YearReviewView {
  const o = state.lastOutcome;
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
      delta: b === null ? 'new' : formatDelta(v - b),
      tone: b === null ? 'neutral' : tone(v - b),
    };
  };
  const lastYear = o.year >= totalYears;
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
    lesson: r.excellentApplied === 0 ? 'Some years are like that. You funded the best you could find.' : missedLesson(r),
    funded: r.funded.map(view),
    missed: r.topMissed.map(view),
    moreMissed: r.missed - r.topMissed.length,
    quality: stat('Quality', o.quality, o.prevQuality),
    diversity: stat('Diversity of ideas', o.diversity, o.prevDiversity),
    nextUp: lastYear ? 'That was the final year. See how you did.' : `Next up: Year ${o.year + 1}. You can change your scheme first.`,
    lastYear,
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
    grantsFunded: state.grantsFunded,
    ideas: ideaViews(state),
  };
}
