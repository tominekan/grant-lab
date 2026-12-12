import { describe, expect, it, vi } from 'vitest';
import { schemeConfig } from '../../src/sim/config';
import { loadGame, newGame, reducer, saveGame, type GameState } from '../../src/game/state';
import { playToEnd, playToScenario, quietGame, run, startGame, step } from './playHelpers';

const snapshot = <T,>(x: T): T => structuredClone(x);

describe('game config', () => {
  it('has the game constants and one grade weighting', () => {
    expect(schemeConfig.game).toEqual({ totalYears: 10, startingTrust: 70 });
    expect(Object.keys(schemeConfig.grade.weights).sort()).toEqual(['cost', 'diversity', 'quality', 'speed', 'trust']);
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
    expect(g.lastYear).toBeNull();
    expect(g.ended).toBeNull();
    expect(g.schemeCost).toBeGreaterThan(0);
  });

  it('start goes to the hub and marks the game started; goTo switches screens', () => {
    expect(newGame(1).started).toBe(false);
    const g = startGame(1);
    expect(g.screen).toBe('hub');
    expect(g.started).toBe(true);
    for (const screen of ['scheme', 'howTo', 'ideas'] as const) {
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
  it('a year goes hub → reviews → news → hub', () => {
    const seen = [startGame(1)];
    for (let i = 0; i < 3; i++) seen.push(step(seen.at(-1)!));
    expect(seen.map((g) => g.screen)).toEqual(['hub', 'review', 'scenario', 'hub']);
    expect(seen.at(-1)!.world.year).toBe(2);
  });

  it('a year with no news goes from the reviews straight back to the hub', () => {
    const review = step(quietGame(1));
    expect(review.screen).toBe('review');
    expect(step(review).screen).toBe('hub');
  });

  it('the reviews are paid for, and income arrives, before the news breaks', () => {
    const hub = startGame(1);
    const review = reducer(hub, { type: 'next' });
    const y = review.lastYear!;
    expect(y.cost).toBeGreaterThan(0);
    expect(review.budget).toBe(hub.budget - y.cost + schemeConfig.budget.yearlyIncome);
    expect(y.budgetAfter).toBe(review.budget);
    const news = reducer(review, { type: 'continue' });
    expect(news.budget).toBe(review.budget);
    expect(reducer(news, { type: 'choose', choice: 1 }).world).toBe(news.world);
  });

  it('keeps one trust value per year, counting the choice', () => {
    const review = reducer(startGame(1), { type: 'next' });
    expect(review.trustHistory).toEqual([review.publicTrust]);
    const out = run(review, { type: 'continue' }, { type: 'choose', choice: 1 });
    expect(out.trustHistory).toEqual([out.publicTrust]);
  });

  it('next is ignored away from the hub; choose is ignored away from a scenario', () => {
    const hub = startGame(1);
    expect(reducer(hub, { type: 'choose', choice: 0 })).toEqual(hub);
    const title = newGame(1);
    expect(reducer(title, { type: 'next' })).toEqual(title);
    const news = playToEnd(startGame(1), undefined, 2);
    expect(news.screen).toBe('scenario');
    expect(reducer(news, { type: 'next' })).toEqual(news);
  });

  it('choose is ignored when the option costs more than the budget', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    expect(s).not.toBeNull();
    const poor: GameState = { ...s, budget: 1000 };
    expect(reducer(poor, { type: 'choose', choice: 0 })).toEqual(poor);
    // B is free, so it still works.
    expect(reducer(poor, { type: 'choose', choice: 1 }).screen).toBe('hub');
  });

  it('after choosing, the hub knows what changed and the idea it unlocked', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    const after = reducer(s, { type: 'choose', choice: 0 });
    expect(after.screen).toBe('hub');
    expect(after.current).toBeNull();
    expect(after.lastOutcome).toEqual({ trustBefore: s.publicTrust, trustAfter: s.publicTrust - 2, idea: 'prestigeNotExpertise' });
    expect(after.ideasUnlocked).toContain('prestigeNotExpertise');
  });

  it('closing the idea card keeps the idea and the trust change; leaving the hub clears both', () => {
    const after = reducer(playToScenario(startGame(1), 'eliteExpose')!, { type: 'choose', choice: 0 });
    const closed = reducer(after, { type: 'dismissIdea' });
    expect(closed.lastOutcome).toEqual({ ...after.lastOutcome, idea: null });
    expect(closed.ideasUnlocked).toEqual(after.ideasUnlocked);
    expect(reducer(after, { type: 'goTo', screen: 'scheme' }).lastOutcome).toBeNull();
    expect(reducer(after, { type: 'next' }).lastOutcome).toBeNull();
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

  it('a choice at trust 0 ends the game as lost', () => {
    const s = playToScenario(startGame(1), 'eliteExpose')!;
    const doomed: GameState = { ...s, publicTrust: 0 };
    const end = reducer(doomed, { type: 'choose', choice: 1 });
    expect(end.publicTrust).toBeLessThanOrEqual(0);
    expect(end.ended).toBe('lost');
    expect(end.screen).toBe('results');
  });

  it('the choice after the final year’s reviews wins', () => {
    const g = playToScenario(startGame(1), 'eliteExpose')!;
    const late: GameState = {
      ...g,
      world: { ...g.world, year: schemeConfig.game.totalYears + 1 },
      publicTrust: 50,
    };
    const end = reducer(late, { type: 'choose', choice: 1 });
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
