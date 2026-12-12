import { IDEAS, type IdeaId } from '../content/ideas';
import { schemeConfig } from '../sim/config';
import { DEFAULT_SCHEME } from '../sim/scheme';
import type { Scheme } from '../sim/types';
import { validateScheme } from '../sim/validate';
import { newWorld, type WorldState } from '../sim/world';
import type { PendingEffect } from './pending';
import { chooseOption, estimateCost, continueYear, startYear, type CurrentScenario, type LastOutcome } from './loop';
import type { NewsItem } from './views';

export type Screen =
  | 'title'
  | 'hub'
  | 'scheme'
  | 'howTo'
  | 'reviewers'
  | 'ideas'
  | 'newsroom'
  | 'scenario'
  | 'outcome'
  | 'review'
  | 'results';

const SCREENS: Screen[] = [
  'title', 'hub', 'scheme', 'howTo', 'reviewers', 'ideas', 'newsroom', 'scenario', 'outcome', 'review', 'results',
];

/** Screens `goTo` may open: the ones that need no scenario or outcome data behind them. */
const NAVIGABLE: Screen[] = ['title', 'hub', 'scheme', 'howTo', 'reviewers', 'ideas', 'newsroom'];

/** The current year is `world.year`. Money is in whole dollars. */
export interface GameState {
  world: WorldState;
  scheme: Scheme;
  publicTrust: number;
  budget: number;
  grantsFunded: number;
  ideasUnlocked: IdeaId[];
  /** Times each scenario has fired, by id. */
  firedScenarios: Partial<Record<string, number>>;
  /** Effects of earlier choices still to come. */
  pending: PendingEffect[];
  screen: Screen;
  /** True once the player has pressed New game; the title screen then offers Continue. */
  started: boolean;
  seed: number;
  /** Public trust at the end of each year played. */
  trustHistory: number[];
  /** The scenario on screen (only while `screen` is 'scenario'). */
  current: CurrentScenario | null;
  /** The year that just ran, for the outcome screen. */
  lastOutcome: LastOutcome | null;
  /** One news item per year played, oldest first. */
  news: NewsItem[];
  ended: 'won' | 'lost' | null;
  /** How many story scenarios the player has dodged (chosen the option that doesn't respond). */
  dodges: number;
  /** Trust and budget when the player pressed Next, before last years' choices caught up. */
  yearStart: { trust: number; budget: number } | null;
  /** Estimated yearly cost of the current scheme, for the hub (a few-run average). */
  schemeCost: number;
}

export function newGame(seed = Date.now()): GameState {
  const world = newWorld();
  return {
    screen: 'title',
    started: false,
    seed,
    world,
    publicTrust: schemeConfig.game.startingTrust,
    budget: schemeConfig.budget.startingBudget,
    grantsFunded: 0,
    ideasUnlocked: [],
    scheme: DEFAULT_SCHEME,
    firedScenarios: {},
    pending: [],
    trustHistory: [],
    current: null,
    lastOutcome: null,
    news: [],
    ended: null,
    dodges: 0,
    yearStart: null,
    schemeCost: estimateCost(world, DEFAULT_SCHEME),
  };
}

export type Action =
  | { type: 'start' }
  | { type: 'goTo'; screen: Screen }
  | { type: 'saveScheme'; scheme: Scheme }
  | { type: 'next' }
  | { type: 'choose'; choice: 0 | 1 }
  | { type: 'continue' }
  | { type: 'restart' };

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'start':
      return { ...state, started: true, screen: 'hub' };
    case 'goTo':
      return NAVIGABLE.includes(action.screen) ? { ...state, screen: action.screen } : state;
    case 'saveScheme': {
      if (!validateScheme(action.scheme).ok) return state;
      return {
        ...state,
        scheme: action.scheme,
        schemeCost: estimateCost(state.world, action.scheme),
        screen: 'hub',
      };
    }
    case 'next':
      return startYear(state);
    case 'choose':
      return chooseOption(state, action.choice);
    case 'continue':
      return continueYear(state);
    case 'restart':
      // A different seed each time, but derived from this one so the reducer stays pure.
      return newGame(Math.imul(state.seed, 1664525) + 1013904223 >>> 0);
  }
}

const SAVE_KEY = 'grant-lab-save-v7';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** True when a parsed save has every field the game reads. */
function looksLikeGameState(x: unknown): x is GameState {
  if (!isObject(x)) return false;
  const world = x.world;
  const scheme = x.scheme;
  return (
    SCREENS.includes(x.screen as Screen) &&
    typeof x.started === 'boolean' &&
    isNum(x.seed) &&
    isObject(world) &&
    isNum(world.year) &&
    Array.isArray(world.history) &&
    isNum(x.publicTrust) &&
    isNum(x.budget) &&
    isNum(x.grantsFunded) &&
    isNum(x.schemeCost) &&
    Array.isArray(x.ideasUnlocked) &&
    x.ideasUnlocked.every((i) => typeof i === 'string' && i in IDEAS) &&
    isObject(x.firedScenarios) &&
    Array.isArray(x.pending) &&
    Array.isArray(x.trustHistory) &&
    Array.isArray(x.news) &&
    'current' in x &&
    'lastOutcome' in x &&
    (x.ended === null || x.ended === 'won' || x.ended === 'lost') &&
    isObject(scheme) &&
    Array.isArray(scheme.reviewers) &&
    Array.isArray(scheme.lines) &&
    isNum(scheme.grantSlots) &&
    (x.screen !== 'scenario' || isObject(x.current)) &&
    ((x.screen !== 'outcome' && x.screen !== 'review') || isObject(x.lastOutcome))
  );
}

export function loadGame(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (looksLikeGameState(parsed)) return parsed;
    }
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  return newGame();
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

