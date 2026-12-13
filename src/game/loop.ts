/** Year-flow helpers used by the reducer. Pure TypeScript, no React. */
import type { IdeaId } from '../content/ideas';
import { storyScenarioById, storyScenarioFor, type ChoiceEffect, type StoryScenario } from '../content/scenarios';
import { schemeConfig } from '../sim/config';
import { makeRng } from '../sim/rng';
import { trustDrift } from '../sim/simulate';
import type { Scheme } from '../sim/types';
import { playYear, type WorldState } from '../sim/world';
import { applyPendingEffects, type PendingEffect } from './pending';
import {
  brokenPromises,
  changeKeepingPromises,
  dodgeScale,
  makePromise,
  settlePromises,
  type SchemePromise,
} from './promises';
import type { GameState } from './state';
import type { SchemeChange } from './schemeChanges';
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
  landed: PendingEffect[];
  quality: number;
  diversity: number;
  prevQuality: number | null;
  prevDiversity: number | null;
  /** Who applied, who got funded, and who was missed. */
  review: YearReview;
}

/** What the player's answer to the news did, shown on the hub until they move on. */
export interface LastOutcome {
  trustBefore: number;
  trustAfter: number;
  /** The idea this choice unlocked, if it is new. */
  idea: IdeaId | null;
}

/** Money is shown to the nearest $100, so it is counted that way too and the numbers on screen add up. */
const roundMoney = (dollars: number) => Math.round(dollars / 100) * 100;

/** Average cost of one year of the scheme from a few seeded runs (for the hub and the editor). */
export function estimateCost(world: WorldState, scheme: Scheme): number {
  const { runs, baseSeed } = schemeConfig.estimate;
  let total = 0;
  for (let i = 0; i < runs; i++) total += playYear(world, scheme, makeRng(baseSeed + i)).result.cost;
  return roundMoney(total / runs);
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

function applyEffect(s: GameState, effect: ChoiceEffect, gift: number, promise?: SchemeChange): GameState {
  // The reviews have already run, so the world is in the year this starts.
  const next = s.world.year;
  switch (effect.kind) {
    case 'scheme':
      return makePromise(s, effect.change, gift);
    case 'income':
      return {
        ...s,
        pending: [
          ...s.pending,
          ...Array.from({ length: effect.years }, (_, i) => ({
            year: next + i,
            kind: 'budget' as const,
            delta: effect.delta,
            ...(promise ? { promise } : {}),
          })),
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
  const dodged = choice !== story.answers && !story.bothAnswer;
  const scale = dodged ? dodgeScale(s.dodges) : 1;
  const promise = story.effects[choice].find((e) => e.kind === 'scheme')?.change;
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
        ...(promise ? { promise } : {}),
      })),
    ],
  };
  const gift = Math.max(0, -story.costs[choice]);
  return story.effects[choice].reduce((g, effect) => applyEffect(g, effect, gift, promise), applied);
}

/** Earlier promises this choice can't be made without breaking. */
export function choiceBreaks(s: GameState, current: CurrentScenario, choice: 0 | 1): SchemePromise[] {
  const effects = storyScenarioById(current.id)?.effects[choice] ?? [];
  return effects.flatMap((e) =>
    e.kind === 'scheme'
      ? brokenPromises({ scheme: changeKeepingPromises(s.scheme, e.change, s.promises), promises: s.promises })
      : [],
  );
}

/**
 * How much more (or, if negative, less) money a choice brings in each year: changes to the fund's income,
 * and to what the reviews cost. 0 once there are no more reviews to run.
 */
export function choiceYearly(s: GameState, current: CurrentScenario, choice: 0 | 1): number {
  if (s.world.year > totalYears) return 0;
  const effects = storyScenarioById(current.id)?.effects[choice] ?? [];
  return effects.reduce((sum, e) => {
    if (e.kind === 'income') return sum + e.delta;
    if (e.kind !== 'scheme') return sum;
    return sum + s.schemeCost - estimateCost(s.world, changeKeepingPromises(s.scheme, e.change, s.promises));
  }, 0);
}

/** The scheme must not cost more than the money left: a funder can't pay reviewers it can't afford. */
export const canAffordYear = (s: GameState): boolean => s.schemeCost <= s.budget;

/**
 * Hub → review. Broken promises are punished, earlier choices catch up, the year's proposals go through the scheme, and the
 * reviews are paid for before the year's income arrives.
 */
export function startYear(state: GameState): GameState {
  if (state.screen !== 'hub' || state.ended || !canAffordYear(state)) return state;
  const { state: s, landed } = applyPendingEffects(settlePromises(state));
  const { world, result } = playYear(s.world, s.scheme, yearRng(s));
  const record = world.history[world.history.length - 1]!;
  const prev = s.world.history[s.world.history.length - 1] ?? null;
  const cost = roundMoney(result.cost);
  const budget = Math.max(0, s.budget - cost + yearlyIncome);
  // A fund already at zero trust is closing: no drift can rescue it.
  const publicTrust = s.publicTrust <= 0 ? 0 : clampTrust(s.publicTrust + trustDrift(result.quality, result.diversity));
  return {
    ...s,
    screen: 'review',
    lastOutcome: null,
    world,
    budget,
    publicTrust,
    trustHistory: [...s.trustHistory, publicTrust],
    schemeCost: estimateCost(world, s.scheme),
    lastYear: {
      year: s.world.year,
      cost,
      budgetBefore: state.budget,
      budgetAfter: budget,
      trustBefore: state.publicTrust,
      trustAfter: publicTrust,
      landed,
      quality: record.quality,
      diversity: record.diversity,
      prevQuality: prev?.quality ?? null,
      prevDiversity: prev?.diversity ?? null,
      review: reviewYear(result),
    },
  };
}

/** Scenario → hub, or the end of the game. Refused (same state back) when the choice costs more than the budget. */
export function chooseOption(state: GameState, choice: 0 | 1): GameState {
  const scenario = state.current;
  const story = scenario && storyScenarioById(scenario.id);
  if (state.screen !== 'scenario' || !story || choiceCost(scenario, choice) > state.budget) return state;

  const s = applyStoryChoice(state, story, choice);
  return endYear({
    ...s,
    current: null,
    trustHistory: [...s.trustHistory.slice(0, -1), s.publicTrust],
    schemeCost: estimateCost(s.world, s.scheme),
    lastOutcome: {
      trustBefore: state.publicTrust,
      trustAfter: s.publicTrust,
      idea: s.ideasUnlocked.find((i) => !state.ideasUnlocked.includes(i)) ?? null,
    },
  });
}

/** Review → the year's news, if the fund is still open. */
export function continueYear(state: GameState): GameState {
  if (state.screen !== 'review') return state;
  const story =
    state.publicTrust > 0 &&
    storyScenarioFor({ ...state.world, year: playedYear(state) }, state.firedScenarios, state.seed, state.promisesKept);
  return story ? { ...state, screen: 'scenario', current: { id: story.id } } : endYear(state);
}

/** Back to the hub for the next year, unless the game is over. */
function endYear(state: GameState): GameState {
  if (state.publicTrust <= 0) return { ...state, ended: 'lost', screen: 'results' };
  if (state.world.year > totalYears) return { ...state, ended: 'won', screen: 'results' };
  return { ...state, screen: 'hub' };
}
