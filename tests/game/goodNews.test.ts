import { describe, expect, it } from 'vitest';
import { GOOD_NEWS } from '../../src/content/goodNews';
import { STORY_SCENARIOS, storyScenarioFor } from '../../src/content/scenarios';
import { scenarioView } from '../../src/game/selectors';
import { reducer, type GameState } from '../../src/game/state';
import { schemeConfig } from '../../src/sim/config';
import { DEFAULT_SCHEME } from '../../src/sim/scheme';
import { newWorld, type WorldState, type YearRecord } from '../../src/sim/world';
import { dodge, respond, startGame, step } from './playHelpers';

const G = schemeConfig.story.goodNews;
const ids = GOOD_NEWS.map((s) => s.id);
const isGood = (id?: string) => ids.includes(id ?? '');

/** `years` years of history with these scores; world.year is the year just played. */
function worldWith(quality: number, diversity: number, year = 4, fundedEliteShare = 0.4): WorldState {
  const history = Array.from({ length: year }, (_, i): YearRecord => ({
    year: i + 1, poolSize: 200, poolNonEliteShare: 0.6, funded: 8, cost: 10_000, weeks: 5, quality, diversity, fundedEliteShare,
  }));
  return { ...newWorld(), year, history };
}
const storyFor = (w: WorldState, fired = {}, kept = 0) => storyScenarioFor(w, fired, 1, kept)?.id;

describe('when good news comes', () => {
  it('only to a fund whose results have earned it', () => {
    expect(storyFor(worldWith(8, 8.6))).toBe('pickingWinners');
    expect(storyFor(worldWith(5, 9.5))).toBe('openDoors');
    expect(storyFor(worldWith(5, 5), {}, G.promisesKept)).toBe('keptWord');
    expect(isGood(storyFor(worldWith(G.winnersQuality - 0.1, G.openDoorsDiversity - 0.1), {}, G.promisesKept - 1))).toBe(false);
  });

  it('only in years 3 to 7, and takes that year’s slot', () => {
    for (let year = 1; year <= 10; year++)
      expect(isGood(storyFor(worldWith(9, 9.5, year), {}, 5)), `year ${year}`).toBe(year >= 3 && year <= 7);
  });

  it('at most twice a game, each once, and after the exposé', () => {
    const w = worldWith(9, 9.5);
    expect(storyFor(w, { pickingWinners: 1 }, 5)).toBe('openDoors');
    expect(isGood(storyFor(w, { pickingWinners: 1, openDoors: 1 }, 5))).toBe(false);
    expect(storyFor(worldWith(9, 9.5, 4, 0.6), {}, 5)).toBe('eliteExpose');
  });

  it('in whole games: good play earns it, at most twice and never outside its years', () => {
    const earned = (pick: typeof respond) => {
      let total = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let g = startGame(seed);
        let count = 0;
        for (let i = 0; i < 80 && g.screen !== 'results'; i++) {
          if (g.screen === 'scenario' && isGood(g.current!.id)) {
            count++;
            expect(g.lastYear!.year).toBeGreaterThanOrEqual(G.firstYear);
            expect(g.lastYear!.year).toBeLessThanOrEqual(G.lastYear);
          }
          g = step(g, pick);
        }
        expect(count).toBeLessThanOrEqual(G.maxPerGame);
        total += count;
      }
      return total;
    };
    expect(earned(respond)).toBeGreaterThan(earned(dodge));
  });
});

describe('what good news does', () => {
  const at = (id: string): GameState => {
    const g = reducer({ ...startGame(3), world: worldWith(8, 9.4, 4) }, { type: 'next' });
    return { ...g, screen: 'scenario', current: { id } };
  };

  it('pays at once, whichever choice is made, and more for the one that teaches less', () => {
    for (const s of GOOD_NEWS) {
      const g = at(s.id);
      const gain = (choice: 0 | 1) => reducer(g, { type: 'choose', choice }).budget - g.budget;
      expect(gain(respond(s.id))).toBeGreaterThan(0);
      expect(gain(dodge(s.id))).toBeGreaterThan(gain(respond(s.id)));
      expect(s.effects.flat().some((e) => e.kind === 'income')).toBe(false);
      expect(scenarioView(g).choices[0].costLabel).toMatch(/^\+\$/);
    }
  });

  it('only boasting counts as a dodge, and costs trust later', () => {
    for (const id of ids) expect(reducer(at(id), { type: 'choose', choice: dodge(id) }).dodges, id).toBe(id === 'pickingWinners' ? 1 : 0);
    const g = at('pickingWinners');
    const boast = reducer(g, { type: 'choose', choice: 1 });
    expect(boast.pending.filter((p) => !g.pending.includes(p))).toEqual([{ year: g.world.year, kind: 'trust', delta: -4 }]);
  });

  it('quotes the game’s own numbers', () => {
    const w = worldWith(8.2, 9.4, 4, 0.25);
    const live = (id: string) => STORY_SCENARIOS.find((s) => s.id === id)!.live!(w);
    expect(live('pickingWinners').dek).toContain('8.2 out of 10');
    expect(live('openDoors').dek).toContain('75%');
  });

  it('uses plain language, with no names of authors', () => {
    expect(JSON.stringify(GOOD_NEWS)).not.toMatch(/Douglas|Longino|Schipani|Santana|Branch|et al|\p{Extended_Pictographic}/u);
  });
});

describe('keeping promises', () => {
  const promised = (change: 'raiseBar' | 'fewBigGrants', keep: boolean) => {
    const g = startGame(1);
    const scheme = change === 'raiseBar' && keep
      ? { ...DEFAULT_SCHEME, reviewers: DEFAULT_SCHEME.reviewers.map((r) => ({ ...r, bar: 0.9 })) }
      : { ...DEFAULT_SCHEME, grantSlots: keep ? 4 : 8 };
    return reducer({ ...g, scheme, promises: [{ change, until: g.world.year, gift: 0 }] }, { type: 'next' }).promisesKept;
  };

  it('counts a promise kept to the end, but not a broken one or a politician’s terms', () => {
    expect(promised('raiseBar', true)).toBe(1);
    expect(promised('raiseBar', false)).toBe(0);
    expect(promised('fewBigGrants', true)).toBe(0);
  });
});
