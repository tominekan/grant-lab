import { STORY_SCENARIOS } from '../../src/content/scenarios';
import { canAffordYear } from '../../src/game/loop';
import { newGame, reducer, type Action, type GameState } from '../../src/game/state';
import { changeKeepingPromises } from '../../src/game/promises';
import { DEFAULT_SCHEME } from '../../src/sim/scheme';
import type { LineSize } from '../../src/sim/types';

export const run = (s: GameState, ...actions: Action[]): GameState => actions.reduce(reducer, s);

export function startGame(seed = 1): GameState {
  return reducer(newGame(seed), { type: 'start' });
}

/** A started game where every story scenario has already fired, so every year is quiet. */
export function quietGame(seed = 1): GameState {
  return { ...startGame(seed), firedScenarios: Object.fromEntries(STORY_SCENARIOS.map((s) => [s.id, 1])) };
}

/** The choice that really responds. */
export const respond = (id: string): 0 | 1 => STORY_SCENARIOS.find((s) => s.id === id)?.answers ?? 0;
/** The other one. */
export const dodge = (id: string): 0 | 1 => (respond(id) === 0 ? 1 : 0);

/**
 * Play one step: hub -> next, review -> continue, scenario -> choose (back to the hub).
 * `pick` chooses 0 (A) or 1 (B) from the scenario id. If a choice is refused (unchanged state),
 * the other one is tried.
 */
export function step(s: GameState, pick: (id: string) => 0 | 1 = () => 0): GameState {
  switch (s.screen) {
    case 'hub':
      return reducer(canAffordYear(s) ? s : trimToBudget(s), { type: 'next' });
    case 'scenario': {
      const want = pick(s.current!.id);
      const first = reducer(s, { type: 'choose', choice: want });
      if (first !== s && first.screen !== 'scenario') return first;
      return reducer(s, { type: 'choose', choice: want === 0 ? 1 : 0 });
    }
    case 'review':
      return reducer(s, { type: 'continue' });
    default:
      return s;
  }
}

/** The starting scheme plus only the promises still running: the cheapest way to break none of them. */
export function onlyPromises(s: GameState): GameState {
  let scheme = DEFAULT_SCHEME;
  s.promises.forEach((p, i) => (scheme = changeKeepingPromises(scheme, p.change, s.promises.slice(0, i))));
  return run({ ...s, screen: 'scheme' }, { type: 'saveScheme', scheme });
}

/**
 * What a player does when the scheme costs more than the money left: drop everything they haven't
 * promised, then read fewer applications until the year is affordable (or every pool line is Few).
 */
const SMALLER: Record<LineSize, LineSize> = { many: 'some', some: 'few', few: 'few' };
export function trimToBudget(s: GameState): GameState {
  let g = onlyPromises(s);
  for (let i = 0; i < 2 && !canAffordYear(g); i++) {
    const lines = g.scheme.lines.map((l) => (l.from === 'pool' ? { ...l, size: SMALLER[l.size] } : l));
    g = run({ ...g, screen: 'scheme' }, { type: 'saveScheme', scheme: { ...g.scheme, lines } });
  }
  return g;
}

/** Play until the results screen (or `maxSteps`). */
export function playToEnd(s: GameState, pick?: (id: string) => 0 | 1, maxSteps = 200): GameState {
  let g = s;
  for (let i = 0; i < maxSteps && g.screen !== 'results'; i++) g = step(g, pick);
  return g;
}

/** Play until a scenario with this id is showing (choosing A elsewhere). Returns null if never reached. */
export function playToScenario(s: GameState, id: string, maxSteps = 100): GameState | null {
  let g = s;
  for (let i = 0; i < maxSteps && g.screen !== 'results'; i++) {
    if (g.screen === 'scenario' && g.current?.id === id) return g;
    g = step(g, () => 0);
  }
  return null;
}

/** Trust or money from earlier choices that landed in the last reviews. */
export const landed = (g: GameState, kind: 'trust' | 'budget') =>
  g.lastYear!.landed.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.delta, 0);
