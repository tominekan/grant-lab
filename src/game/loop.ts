/** Year-flow helpers used by the reducer. Pure TypeScript, no React. */
import type { IdeaId } from '../content/ideas';
import { LIMBO_TEXT, storyScenarioById, storyScenarioFor, type StoryScenario } from '../content/scenarios';
import { schemeConfig } from '../sim/config';
import { makeRng } from '../sim/rng';
import { trustDrift } from '../sim/simulate';
import type { Scheme } from '../sim/types';
import { playYear, type WorldState } from '../sim/world';
import {
  LIMBO_SCENARIOS,
  applyPendingEffects,
  nextLimboScenario,
  resolveLimboScenario,
  type LimboScenario,
  type LimboScenarioId,
} from './limboScenarios';
import type { GameState } from './state';
import type { NewsItem } from './views';
import { reviewYear, type YearReview } from './yearReview';

const { totalYears } = schemeConfig.game;
const { yearlyIncome } = schemeConfig.budget;
const C = schemeConfig.scenarios;

export type CurrentScenario = { source: 'story'; id: string } | { source: 'limbo'; id: LimboScenarioId };

/** Everything the outcome screen needs about the year that just ran. */
export interface LastOutcome {
  year: number;
  /** null in a quiet year. */
  choice: 0 | 1 | null;
  scenario: CurrentScenario | null;
  /** Actual simulated cost of the year's review, in dollars. */
  cost: number;
  /** Money the chosen option cost. */
  choiceCost: number;
  budgetBefore: number;
  budgetAfter: number;
  trustBefore: number;
  trustAfter: number;
  quality: number;
  diversity: number;
  prevQuality: number | null;
  prevDiversity: number | null;
  funded: number;
  backlog: number;
  /** Trust changes still to come from this choice, summed (0 if none). */
  pendingDelta: number;
  /** The year the last of them lands. */
  pendingYear: number | null;
  /** The first idea unlocked this year. */
  idea: IdeaId | null;
  /** Who applied, who got funded, and who was missed. */
  review: YearReview;
}

/** Average cost of one year of the scheme from a few seeded runs (hub estimate). */
export function estimateCost(world: WorldState, scheme: Scheme): number {
  const { runs, baseSeed } = schemeConfig.estimate;
  let total = 0;
  for (let i = 0; i < runs; i++) total += playYear(world, scheme, makeRng(baseSeed + i)).result.cost;
  return Math.round(total / runs);
}

const clampTrust = (t: number) => Math.min(100, Math.max(0, t));
const yearRng = (s: GameState) => makeRng(s.seed + s.world.year);
const choiceRng = (s: GameState) => makeRng((s.seed ^ 0x9e3779b9) + s.world.year);

/** Money the player's choice costs, in dollars. */
export function choiceCost(current: CurrentScenario, choice: 0 | 1): number {
  if (current.source === 'story') return storyScenarioById(current.id)?.costs[choice] ?? 0;
  if (choice === 1) return 0;
  if (current.id === 'stuckInReview') return C.stuckLotteryCost;
  if (current.id === 'earlyCareerExodus') return C.exodusFastTrackCost;
  return 0;
}

export function limboScenarioById(id: LimboScenarioId): LimboScenario {
  return LIMBO_SCENARIOS.find((s) => s.id === id)!;
}

function unlock(ideas: IdeaId[], id: IdeaId | null): IdeaId[] {
  return id && !ideas.includes(id) ? [...ideas, id] : ideas;
}

/** Swap the first Relevant Experts block (else the first General Scientists block) for its underrepresented twin. */
export function swapInUnderrepresented(scheme: Scheme): Scheme {
  const target =
    scheme.reviewers.find((r) => r.type === 'relevantExperts') ??
    scheme.reviewers.find((r) => r.type === 'generalScientists');
  if (!target) return scheme;
  const type = target.type === 'relevantExperts' ? 'underrepRelevantExperts' : 'underrepGeneralScientists';
  return { ...scheme, reviewers: scheme.reviewers.map((r) => (r === target ? { ...r, type } : r)) };
}

function applyStoryChoice(s: GameState, story: StoryScenario, choice: 0 | 1): GameState {
  const year = s.world.year;
  return {
    ...s,
    firedScenarios: { ...s.firedScenarios, [story.id]: (s.firedScenarios[story.id] ?? 0) + 1 },
    budget: s.budget - story.costs[choice],
    publicTrust: clampTrust(s.publicTrust + story.trustNow[choice]),
    scheme: story.redesignSwapsReviewers[choice] ? swapInUnderrepresented(s.scheme) : s.scheme,
    ideasUnlocked: unlock(s.ideasUnlocked, story.ideas[choice]),
    pending: [
      ...s.pending,
      ...story.trustLater[choice].map(([later, delta]) => ({ year: year + later, kind: 'trust' as const, delta })),
    ],
  };
}

/** Quiet-year headlines, picked from how the year went. */
function quietNews(year: number, funded: number, quality: number, diversity: number, backlog: number): NewsItem {
  const item = (headline: string, tone: NewsItem['tone']): NewsItem => ({ year, headline, tone });
  if (funded === 0) return item('Fund hands out no grants this year', 'bad');
  if (quality >= 7 && diversity >= 7) return item('Fund’s picks praised as both strong and varied', 'good');
  if (quality >= 7) return item('Experts praise the strength of this year’s grants', 'good');
  if (diversity <= 4) return item('Critics note grants went to the usual suspects', 'bad');
  if (quality <= 4) return item('Researchers question this year’s choices', 'bad');
  if (backlog >= C.stuckBacklog / 2) return item('Applicants say the wait for an answer is too long', 'bad');
  return item(`Fund announces ${funded} new grants`, 'neutral');
}

/** Run the year and settle money, trust, news and the outcome record. */
function settleYear(
  before: GameState,
  s: GameState,
  scenario: CurrentScenario | null,
  choice: 0 | 1 | null,
  cost: number,
): GameState {
  const year = s.world.year;
  const { world, result } = playYear(s.world, s.scheme, yearRng(s), s.budget);
  const record = world.history[world.history.length - 1];
  const prev = s.world.history[s.world.history.length - 1] ?? null;
  const budgetAfter = Math.max(0, s.budget - result.cost + yearlyIncome);
  // A foundation already at zero trust is closing: no drift can rescue it.
  const trustAfter =
    s.publicTrust <= 0 ? 0 : clampTrust(s.publicTrust + trustDrift(result.quality, result.diversity));
  const futureTrust = s.pending.filter((p) => p.kind === 'trust' && p.year > year);
  const newIdea = s.ideasUnlocked.find((i) => !before.ideasUnlocked.includes(i)) ?? null;

  let news: NewsItem;
  if (scenario && choice !== null) {
    const text =
      scenario.source === 'story'
        ? storyScenarioById(scenario.id)!.outcomes[choice]
        : LIMBO_TEXT[scenario.id].outcomes[choice];
    news = { year, headline: text.headline, tone: text.newsTone };
  } else {
    news = quietNews(year, record.funded, record.quality, record.diversity, record.backlogAfter);
  }

  const next: GameState = {
    ...s,
    screen: 'outcome',
    world,
    current: null,
    budget: budgetAfter,
    publicTrust: trustAfter,
    grantsFunded: s.grantsFunded + record.funded,
    trustHistory: [...s.trustHistory, trustAfter],
    news: [...s.news, news],
    schemeCost: estimateCost(world, s.scheme),
    lastOutcome: {
      year,
      choice,
      scenario,
      cost: result.cost,
      choiceCost: cost,
      budgetBefore: before.budget,
      budgetAfter,
      trustBefore: before.publicTrust,
      trustAfter,
      quality: record.quality,
      diversity: record.diversity,
      prevQuality: prev?.quality ?? null,
      prevDiversity: prev?.diversity ?? null,
      funded: record.funded,
      backlog: record.backlogAfter,
      pendingDelta: futureTrust.reduce((a, p) => a + (p as { delta: number }).delta, 0),
      pendingYear: futureTrust.length ? Math.max(...futureTrust.map((p) => p.year)) : null,
      idea: newIdea,
      review: reviewYear(result),
    },
  };
  return next;
}

/** Hub → scenario, or straight to the outcome in a year with no scenario. */
export function startYear(state: GameState): GameState {
  if (state.screen !== 'hub' || state.ended) return state;
  const s = applyPendingEffects(state);
  if (s.publicTrust <= 0) return { ...s, ended: 'lost', screen: 'results' };

  const limbo = nextLimboScenario(s);
  if (limbo) return { ...s, screen: 'scenario', current: { source: 'limbo', id: limbo.id } };
  const story = storyScenarioFor(s.world, s.firedScenarios);
  if (story) return { ...s, screen: 'scenario', current: { source: 'story', id: story.id } };
  return settleYear(state, s, null, null, 0);
}

/** Scenario → outcome. Refused (same state back) when the choice costs more than the budget. */
export function chooseOption(state: GameState, choice: 0 | 1): GameState {
  const current = state.current;
  if (state.screen !== 'scenario' || !current) return state;
  const cost = choiceCost(current, choice);
  if (cost > state.budget) return state;

  let applied: GameState;
  if (current.source === 'story') {
    const story = storyScenarioById(current.id);
    if (!story) return state;
    applied = applyStoryChoice(state, story, choice);
  } else {
    applied = resolveLimboScenario(state, current.id, choice, choiceRng(state));
  }
  return settleYear(state, applied, current, choice, cost);
}

/** Outcome → year in review → hub, or → results after the last year or when trust hit 0. */
export function continueYear(state: GameState): GameState {
  if (state.screen !== 'outcome' && state.screen !== 'review') return state;
  if (state.publicTrust <= 0) return { ...state, ended: 'lost', screen: 'results' };
  if (state.screen === 'outcome') return { ...state, screen: 'review' };
  if (state.world.year > totalYears) return { ...state, ended: 'won', screen: 'results' };
  return { ...state, screen: 'hub' };
}
