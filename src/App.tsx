import { useEffect, useReducer } from 'react';
import { loadGame, reducer, saveGame } from './game/state';

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);

  useEffect(() => saveGame(state), [state]);

  // Placeholder until the real screens exist in src/screens/.
  return (
    <main style={{ maxWidth: 720, margin: '48px auto', padding: '0 16px' }}>
      <h1 style={{ fontSize: 36 }}>The Open Science Fund</h1>
      <hr className="double-rule" />
      <p className="label">Screen: {state.screen} · Year {state.world.year}</p>
      <p>Public trust {state.publicTrust} · Budget ${Math.round(state.budget / 1000)}k</p>
      <button className="btn btn-next" onClick={() => dispatch({ type: 'chooseMission', mission: 'reliable' })}>
        Start
      </button>
    </main>
  );
}
