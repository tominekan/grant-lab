import { schemeConfig } from '../sim/config';
import { DEFAULT_SCHEME } from '../sim/scheme';
import type { Scheme } from '../sim/types';
import { newWorld } from '../sim/world';
import type { LimboSlice } from './limboScenarios';

export type Mission = 'fastCheap' | 'reliable' | 'boldIdeas' | 'fairInclusive';

export type Screen = 'title' | 'hub' | 'scheme' | 'howTo' | 'scenario' | 'outcome' | 'results';

/** The current year is `world.year`. Money is in whole dollars. */
export interface GameState extends LimboSlice {
  screen: Screen;
  mission: Mission | null;
  seed: number;
  trustHistory: number[];
}

export function newGame(seed = Date.now()): GameState {
  return {
    screen: 'title',
    mission: null,
    seed,
    world: newWorld(),
    publicTrust: 70,
    budget: schemeConfig.budget.startingBudget,
    grantsFunded: 0,
    ideasUnlocked: [],
    scheme: DEFAULT_SCHEME,
    firedScenarios: {},
    pending: [],
    forcedScenario: null,
    trustHistory: [],
  };
}

export type Action =
  | { type: 'chooseMission'; mission: Mission }
  | { type: 'goTo'; screen: Screen }
  | { type: 'saveScheme'; scheme: Scheme }
  | { type: 'restart' };

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'chooseMission':
      return { ...state, mission: action.mission, screen: 'hub' };
    case 'goTo':
      return { ...state, screen: action.screen };
    case 'saveScheme':
      return { ...state, scheme: action.scheme, screen: 'hub' };
    case 'restart':
      return newGame();
  }
}

const SAVE_KEY = 'grant-lab-save-v2';

export function loadGame(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw) as GameState;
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
