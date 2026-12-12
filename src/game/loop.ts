/** Year-flow helpers used by the reducer. Pure TypeScript, no React. */
import type { IdeaId } from '../content/ideas';
import { storyScenarioById, storyScenarioFor, type ChoiceEffect, type StoryScenario } from '../content/scenarios';
import { schemeConfig } from '../sim/config';
import { makeRng } from '../sim/rng';
import { trustDrift } from '../sim/simulate';
import type { Scheme } from '../sim/types';
import { playYear, type WorldState } from '../sim/world';
import { applyPendingEffects } from './pending';
import type { GameState } from './state';
import { changeScheme } from './schemeChanges';
import { reviewYear, type YearReview } from './yearReview';

const { totalYears } = schemeConfig.game;
const { yearlyIncome } = schemeConfig.budget;

export interface CurrentScenario {
  id: string;
}

/** The year's reviews: what the review screen shows, before any news breaks. */
export interface LastYear {
  year: number;
  /** Actual simulated cost of the year's review, in dollars. */
  cost: number;
  budgetBefore: number;
  budgetAfter: number;
  trustBefore: number;
  trustAfter: number;
  /** Trust and budget changes from earlier choices that landed this year. */
  carriedTrust: number;
  carriedBudget: number;
  quality: number;
  diversity: number;
  prevQuality: number | null;
  prevDiversity: number | null;
  /** Who applied, who got funded, and who was missed. */
  review: YearReview;
}

/** What the player's answer to the news did. */
export interface LastOutcome {
  year: number;
  choice: 0 | 1;
  scenario: CurrentScenario;
  /** Money the chosen option cost. */
  choiceCost: number;
  budgetBefore: number;
  budgetAfter: number;
  trustBefore: number;
  trustAfter: number;
  /** Trust changes still to come, summed (0 if none). */
  pendingDelta: number;
  /** The year the last of them lands. */
  pendingYear: number | null;
  /** The idea this choice unlocked, if it is new. */
  idea: IdeaId | null;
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
/** The year whose reviews just ran. `world.year` moves on as soon as they have. */
const playedYear = (s: GameState) => s.world.year - 1;

/** Money the player's choice costs, in dollars. Negative when the choice brings money in. */
export function choiceCost(current: CurrentScenario, choice: 0 | 1): number {
  return storyScenarioById(current.id)?.costs[choice] ?? 0;
}

function unlock(ideas: IdeaId[], id: IdeaId | null): IdeaId[] {
  return id && !ideas.includes(id) ? [...ideas, id] : ideas;
}

function applyEffect(s: GameState, effect: ChoiceEffect): GameState {
  // The reviews have already run, so the world is in the year this starts.
  const next = s.world.year;
  switch (effect.kind) {
    case 'scheme':
      return { ...s, scheme: changeScheme(s.scheme, effect.change) };
    case 'income':
      return {
        ...s,
        pending: [
          ...s.pending,
          ...Array.from({ length: effect.years }, (_, i) => ({ year: next + i, kind: 'budget' as const, delta: effect.delta })),
        ],
      };
    case 'applicants':
      return {
        ...s,
        world: { ...s.world, nonEliteMultiplier: { value: effect.nonElite, fromYear: next, untilYear: next + effect.years - 1 } },
      };
  }
}

function applyStoryChoice(s: GameState, story: StoryScenario, choice: 0 | 1): GameState {
  const year = playedYear(s);
  const dodged = choice !== story.answers;
  const scale = dodged ? 1 + schemeConfig.story.dodgeEscalation * s.dodges : 1;
  const applied: GameState = {
    ...s,
    dodges: s.dodges + (dodged ? 1 : 0),
    firedScenarios: { ...s.firedScenarios, [story.id]: (s.firedScenarios[story.id] ?? 0) + 1 },
    budget: s.budget - story.costs[choice],
    publicTrust: clampTrust(s.publicTrust + story.trustNow[choice]),
    ideasUnlocked: unlock(s.ideasUnlocked, story.ideas[choice]),
    pending: [
      ...s.pending,
      ...story.trustLater[choice].map(([later, delta]) => ({
        year: year + later,
        kind: 'trust' as const,
        delta: delta < 0 ? Math.round(delta * scale) : delta,
      })),
    ],
  };
  return story.effects[choice].reduce(applyEffect, applied);
}

/** The scheme must not cost more than the money left: a funder can't pay reviewers it can't afford. */
export const canAffordYear = (s: GameState): boolean => s.schemeCost <= s.budget;

/**
 * Hub → review. Earlier choices catch up, the year's proposals go through the scheme, and the
 * reviews are paid for before the year's income arrives.
 */
export function startYear(state: GameState): GameState {
  if (state.screen !== 'hub' || state.ended || !canAffordYear(state)) return state;
  const s = applyPendingEffects(state);
  const { world, result } = playYear(s.world, s.scheme, yearRng(s), s.budget);
  const record = world.history[world.history.length - 1]!;
  const prev = s.world.history[s.world.history.length - 1] ?? null;
  const budget = Math.max(0, s.budget - result.cost + yearlyIncome);
  // A foundation already at zero trust is closing: no drift can rescue it.
  const publicTrust = s.publicTrust <= 0 ? 0 : clampTrust(s.publicTrust + trustDrift(result.quality, result.diversity));
  return {
    ...s,
    screen: 'review',
    world,
    budget,
    publicTrust,
    trustHistory: [...s.trustHistory, publicTrust],
    schemeCost: estimateCost(world, s.scheme),
    lastYear: {
      year: s.world.year,
      cost: result.cost,
      budgetBefore: state.budget,
      budgetAfter: budget,
      trustBefore: state.publicTrust,
      trustAfter: publicTrust,
      carriedTrust: s.publicTrust - state.publicTrust,
      carriedBudget: s.budget - state.budget,
      quality: record.quality,
      diversity: record.diversity,
      prevQuality: prev?.quality ?? null,
      prevDiversity: prev?.diversity ?? null,
      review: reviewYear(result),
    },
  };
}

/** Scenario → outcome. Refused (same state back) when the choice costs more than the budget. */
export function chooseOption(state: GameState, choice: 0 | 1): GameState {
  const scenario = state.current;
  const story = scenario && storyScenarioById(scenario.id);
  if (state.screen !== 'scenario' || !story) return state;
  const cost = choiceCost(scenario, choice);
  if (cost > state.budget) return state;

  const s = applyStoryChoice(state, story, choice);
  const futureTrust = s.pending.filter((p) => p.kind === 'trust');
  return {
    ...s,
    screen: 'outcome',
    current: null,
    trustHistory: [...s.trustHistory.slice(0, -1), s.publicTrust],
    schemeCost: estimateCost(s.world, s.scheme),
    lastOutcome: {
      year: playedYear(s),
      choice,
      scenario,
      choiceCost: cost,
      budgetBefore: state.budget,
      budgetAfter: s.budget,
      trustBefore: state.publicTrust,
      trustAfter: s.publicTrust,
      pendingDelta: futureTrust.reduce((a, p) => a + p.delta, 0),
      pendingYear: futureTrust.length ? Math.max(...futureTrust.map((p) => p.year)) : null,
      idea: s.ideasUnlocked.find((i) => !state.ideasUnlocked.includes(i)) ?? null,
    },
  };
}

/** Review → the year's news; outcome → hub. Either can end the game. */
export function continueYear(state: GameState): GameState {
  if (state.screen !== 'review' && state.screen !== 'outcome') return state;
  if (state.publicTrust <= 0) return { ...state, ended: 'lost', screen: 'results' };
  if (state.screen === 'review') {
    const story = storyScenarioFor({ ...state.world, year: playedYear(state) }, state.firedScenarios, state.seed);
    if (story) return { ...state, screen: 'scenario', current: { id: story.id } };
  }
  if (state.world.year > totalYears) return { ...state, ended: 'won', screen: 'results' };
  return { ...state, screen: 'hub' };
}
