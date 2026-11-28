import { newGame, reducer, type Action, type GameState, type Mission } from '../../src/game/state';

export const run = (s: GameState, ...actions: Action[]): GameState => actions.reduce(reducer, s);

export function startGame(seed = 1, mission: Mission = 'reliable'): GameState {
  return reducer(newGame(seed), { type: 'chooseMission', mission });
}

/**
 * Play one step: hub -> next, scenario -> choose, outcome -> continue.
 * `pick` chooses 0 (A) or 1 (B) from the scenario id. If a choice is refused (unchanged state),
 * the other one is tried.
 */
export function step(s: GameState, pick: (id: string) => 0 | 1 = () => 0): GameState {
  switch (s.screen) {
    case 'hub':
      return reducer(s, { type: 'next' });
    case 'scenario': {
      const want = pick(s.current!.id);
      const first = reducer(s, { type: 'choose', choice: want });
      if (first !== s && first.screen !== 'scenario') return first;
      return reducer(s, { type: 'choose', choice: want === 0 ? 1 : 0 });
    }
    case 'outcome':
      return reducer(s, { type: 'continue' });
    default:
      return s;
  }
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
