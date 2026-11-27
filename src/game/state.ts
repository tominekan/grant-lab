import { DEFAULT_SCHEME } from '../sim/scheme';
import type { Scheme } from '../sim/types';

export type Mission = 'fastCheap' | 'reliable' | 'boldIdeas' | 'fairInclusive';

export type Screen = 'title' | 'hub' | 'scheme' | 'howTo' | 'scenario' | 'outcome' | 'results';

export interface GameState {
  screen: Screen;
  mission: Mission | null;
  seed: number;
  year: number;
  publicTrust: number;
  budget: number;
  grantsFunded: number;
  ideasUnlocked: string[];
  scheme: Scheme;
  trustHistory: number[];
}

export function newGame(seed = Date.now()): GameState {
  return {
    screen: 'title',
    mission: null,
    seed,
    year: 1,
    publicTrust: 70,
    budget: 100,
    grantsFunded: 0,
    ideasUnlocked: [],
    scheme: DEFAULT_SCHEME,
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

const SAVE_KEY = 'grant-lab-save-v1';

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
