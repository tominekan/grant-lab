import { describe, expect, it, vi } from 'vitest';
import { schemeConfig } from '../../src/sim/config';
import { loadGame, newGame, reducer, saveGame, type GameState } from '../../src/game/state';
import { playToEnd, playToScenario, run, startGame, step } from './playHelpers';

const snapshot = <T,>(x: T): T => structuredClone(x);

describe('game config', () => {
  it('has the game constants and four missions', () => {
    expect(schemeConfig.game).toEqual({ totalYears: 10, startingTrust: 70 });
    expect(Object.keys(schemeConfig.missions).sort()).toEqual(['boldIdeas', 'fairInclusive', 'fastCheap', 'reliable']);
    for (const m of Object.values(schemeConfig.missions)) {
      expect(Object.keys(m.weights).sort()).toEqual(['cost', 'diversity', 'quality', 'speed', 'trust']);
    }
  });
});

describe('new game and navigation', () => {
  it('is deterministic given the seed', () => {
    expect(newGame(5)).toEqual(newGame(5));
  });

  it('starts on the title screen in year 1 with starting trust and budget', () => {
    const g = newGame(1);
    expect(g.screen).toBe('title');
    expect(g.world.year).toBe(1);
    expect(g.publicTrust).toBe(schemeConfig.game.startingTrust);
    expect(g.budget).toBe(schemeConfig.budget.startingBudget);
    expect(g.current).toBeNull();
    expect(g.lastOutcome).toBeNull();
    expect(g.news).toEqual([]);
    expect(g.ended).toBeNull();
    expect(g.schemeCost).toBeGreaterThan(0);
  });

  it('chooseMission goes to the hub; goTo switches screens', () => {
    const g = startGame(1, 'boldIdeas');
    expect(g.screen).toBe('hub');
    expect(g.mission).toBe('boldIdeas');
    for (const screen of ['scheme', 'howTo', 'reviewers', 'ideas', 'newsroom'] as const) {
      expect(reducer(g, { type: 'goTo', screen }).screen).toBe(screen);
    }
  });

  it('saveScheme updates the scheme and its cost, and returns to the hub', () => {
    const g = startGame(1);
    const cheaper = {
      ...g.scheme,
      reviewers: g.scheme.reviewers.map((r) => ({ ...r, type: 'generalPopulation' as const })),
    };
    const after = run(g, { type: 'goTo', screen: 'scheme' }, { type: 'saveScheme', scheme: cheaper });
    expect(after.screen).toBe('hub');
    expect(after.scheme).toEqual(cheaper);
    expect(after.schemeCost).toBeLessThan(g.schemeCost);
  });

  it('restart gives a fresh game on the title screen', () => {
    const played = playToEnd(startGame(2));
    const fresh = reducer(played, { type: 'restart' });
    expect(fresh.screen).toBe('title');
    expect(fresh.world.year).toBe(1);
    expect(fresh.ended).toBeNull();
    expect(fresh.trustHistory).toEqual([]);
  });
});

describe('reducer purity', () => {
  it('never mutates its input and is repeatable', () => {
    let g = startGame(3);
    for (let i = 0; i < 12; i++) {
      const before = snapshot(g);
      const a = step(g);
      expect(g).toEqual(before);
      expect(step(g)).toEqual(a);
      g = a;
    }
  });
});

describe('year flow', () => {
  it('next from the hub opens a scenario or plays a quiet year; year 1 is quiet or a scenario, never stuck', () => {
    const g = reducer(startGame(1), { type: 'next' });
    expect(['scenario', 'outcome']).toContain(g.screen);
    if (g.screen === 'scenario') expect(g.current).not.toBeNull();
    else {
      expect(g.current).toBeNull();
      expect(g.lastOutcome?.choice).toBeNull();
      expect(g.world.year).toBe(2);
    }
  });

  it('a quiet year funds grants, charges the scheme, adds income, logs news and trust history', () => {
    const g0 = startGame(1);
    let g = g0;
    // Find the first quiet year by playing until an outcome with no choice shows.
    for (let i = 0; i < 40 && !(g.screen === 'outcome' && g.lastOutcome?.choice === null); i++) g = step(g);
    expect(g.screen).toBe('outcome');
    expect(g.lastOutcome?.choice).toBeNull();
    expect(g.grantsFunded).toBeGreaterThan(0);
    expect(g.news.length).toBeGreaterThan(0);
    expect(g.news[g.news.length - 1].year).toBe(g.world.year - 1);
    expect(g.trustHistory).toHaveLength(g.world.year - 1);
    expect(g.publicTrust).toBeGreaterThanOrEqual(0);
    expect(g.publicTrust).toBeLessThanOrEqual(100);
    expect(g.trustHistory[g.trustHistory.length - 1]).toBe(g.publicTrust);
  });

  it('budget goes down by the scheme cost and up by income each played year', () => {
    let g = reducer(startGame(1), { type: 'next' });
    if (g.screen === 'scenario') g = reducer(g, { type: 'choose', choice: 1 });
    // choice B of a story scenario costs $0; limbo B ones too.
    // The year charges the ACTUAL simulated cost (lastOutcome.cost), not the hub's estimate.
    const spent = schemeConfig.budget.startingBudget - g.budget;
    expect(g.lastOutcome!.cost).toBeGreaterThan(0);
    expect(spent).toBe(g.lastOutcome!.cost - schemeConfig.budget.yearlyIncome);
  });

  it('next is ignored away from the hub; choose is ignored away from a scenario', () => {
    const hub = startGame(1);
    expect(reducer(hub, { type: 'choose', choice: 0 })).toEqual(hub);
    const title = newGame(1);
    expect(reducer(title, { type: 'next' })).toEqual(title);
    const out = playToEnd(startGame(1), undefined, 3);
    if (out.screen === 'outcome') expect(reducer(out, { type: 'next' })).toEqual(out);
  });

  it('choose is ignored when the option costs more than the budget', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    expect(s).not.toBeNull();
    const poor: GameState = { ...s, budget: 1000 };
    expect(reducer(poor, { type: 'choose', choice: 0 })).toEqual(poor);
    // B is free, so it still works.
    expect(reducer(poor, { type: 'choose', choice: 1 }).screen).toBe('outcome');
  });

  it('after choosing, the scenario is cleared, the year advances and lastOutcome records it', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    const year = s.world.year;
    const after = reducer(s, { type: 'choose', choice: 0 });
    expect(after.screen).toBe('outcome');
    expect(after.current).toBeNull();
    expect(after.world.year).toBe(year + 1);
    expect(after.lastOutcome?.choice).toBe(0);
    expect(after.ideasUnlocked).toContain('prestigeNotExpertise');
  });

  it('continue returns to the hub mid-game', () => {
    const g = playToScenario(startGame(1), 'eliteExpose')!;
    const out = reducer(g, { type: 'choose', choice: 1 });
    expect(reducer(out, { type: 'continue' }).screen).toBe('hub');
  });
});

describe('endings', () => {
  it('finishing 10 years wins and shows results; next is then ignored', () => {
    const end = playToEnd(startGame(4), () => 0);
    expect(end.screen).toBe('results');
    if (end.ended === 'won') {
      expect(end.world.year).toBe(schemeConfig.game.totalYears + 1);
      expect(end.trustHistory).toHaveLength(schemeConfig.game.totalYears);
    } else {
      expect(end.ended).toBe('lost');
      expect(end.publicTrust).toBeLessThanOrEqual(0);
    }
    expect(reducer(end, { type: 'next' })).toEqual(end);
  });

  it('trust at 0 ends the game as lost on continue', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    const doomed: GameState = { ...s, publicTrust: 0 };
    const out = reducer(doomed, { type: 'choose', choice: 1 });
    expect(out.publicTrust).toBeLessThanOrEqual(0);
    const end = reducer(out, { type: 'continue' });
    expect(end.ended).toBe('lost');
    expect(end.screen).toBe('results');
  });

  it('past the final year, continue wins', () => {
    const g = startGame(1);
    const late: GameState = {
      ...g,
      screen: 'outcome',
      world: { ...g.world, year: schemeConfig.game.totalYears + 1 },
      publicTrust: 50,
    };
    const end = reducer(late, { type: 'continue' });
    expect(end.ended).toBe('won');
    expect(end.screen).toBe('results');
  });
});

describe('save and load', () => {
  const store = () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  };

  it('round-trips a current save', () => {
    store();
    const g = step(startGame(7));
    saveGame(g);
    expect(loadGame()).toEqual(g);
    vi.unstubAllGlobals();
  });

  it('an old save without `current` yields a fresh game', () => {
    store();
    const { current: _drop, ...old } = startGame(7);
    saveGame(old as unknown as GameState);
    const loaded = loadGame();
    expect(loaded.screen).toBe('title');
    expect(loaded.current).toBeNull();
    expect(loaded.world.year).toBe(1);
    vi.unstubAllGlobals();
  });
});

describe('core asymmetry: responding beats saying nothing', () => {
  const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const play = (seed: number, exposeChoice: 0 | 1): GameState =>
    playToEnd(startGame(seed), (id) => (id === 'eliteExpose' ? exposeChoice : 0));
  const trustAt = (g: GameState, year: number) =>
    g.trustHistory[Math.min(year, g.trustHistory.length) - 1] ?? g.publicTrust;

  const runsA = SEEDS.map((s) => play(s, 0));
  const runsB = SEEDS.map((s) => play(s, 1));

  it('right after the exposé, saying nothing looks the same or better', () => {
    expect(mean(runsB.map((g) => trustAt(g, 3)))).toBeGreaterThanOrEqual(mean(runsA.map((g) => trustAt(g, 3))) - 1);
  });

  it('by year 5, redesigning has higher mean trust', () => {
    expect(mean(runsA.map((g) => trustAt(g, 5)))).toBeGreaterThan(mean(runsB.map((g) => trustAt(g, 5))));
  });

  it('at game end, redesigning has higher mean trust', () => {
    expect(mean(runsA.map((g) => g.publicTrust))).toBeGreaterThan(mean(runsB.map((g) => g.publicTrust)));
  });
});
