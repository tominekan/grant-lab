import { describe, expect, it } from 'vitest';
import { recentEliteShares, STORY_SCENARIOS, storyScenarioFor, type StoryScenario } from '../../src/content/scenarios';
import { scenarioView } from '../../src/game/selectors';
import { newWorld, type WorldState, type YearRecord } from '../../src/sim/world';
import { schemeConfig } from '../../src/sim/config';
import { applyPendingEffects } from '../../src/game/pending';
import { reducer } from '../../src/game/state';
import { playToScenario, startGame, step } from './playHelpers';

describe('story scenario list', () => {
  it('has unique ids and valid years', () => {
    const ids = STORY_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of STORY_SCENARIOS) {
      expect(s.year).toBeGreaterThanOrEqual(1);
      expect(s.year).toBeLessThanOrEqual(10);
    }
  });

  it('includes the Elite-schools exposé, due from year 3', () => {
    const e = STORY_SCENARIOS.find((s) => s.id === 'eliteExpose');
    expect(e?.year).toBe(3);
  });
});

describe('Elite-schools exposé', () => {
  const atExpose = () => playToScenario(startGame(11), 'eliteExpose')!;

  it('is offered in year 3', () => {
    const s = atExpose();
    expect(s).not.toBeNull();
    expect(s.screen).toBe('scenario');
    expect(scenarioView(s).year).toBe(3);
    expect(s.current).toEqual({ id: 'eliteExpose' });
  });

  it('A costs $4,000, drops trust by 2 now, and queues +4 next year and +4 after', () => {
    const s = atExpose();
    const a = reducer(s, { type: 'choose', choice: 0 });
    expect(a.budget).toBe(s.budget - 4000);
    const trust = a.pending.filter((p) => p.kind === 'trust' && !s.pending.includes(p));
    expect(trust.map((p) => [p.year, (p as { delta: number }).delta]).sort()).toEqual([
      [4, 4],
      [5, 4],
    ]);
    expect(a.ideasUnlocked).toContain('prestigeNotExpertise');
  });

  it('A swaps the first Relevant Experts block for Underrepresented Relevant Experts', () => {
    const s = atExpose();
    const had = s.scheme.reviewers.find((r) => r.type === 'relevantExperts');
    expect(had).toBeDefined();
    const a = reducer(s, { type: 'choose', choice: 0 });
    const node = a.scheme.reviewers.find((r) => r.id === had!.id)!;
    expect(node.type).toBe('underrepRelevantExperts');
    expect(a.scheme.reviewers).toHaveLength(s.scheme.reviewers.length);
    expect(a.scheme.lines).toEqual(s.scheme.lines);
  });

  it('A swaps the first General Scientists block when there are no Relevant Experts', () => {
    const s = atExpose();
    const noExperts = {
      ...s,
      scheme: {
        ...s.scheme,
        reviewers: s.scheme.reviewers.map((r) =>
          r.type === 'relevantExperts' ? { ...r, type: 'generalScientists' as const } : r,
        ),
      },
    };
    const a = reducer(noExperts, { type: 'choose', choice: 0 });
    expect(a.scheme.reviewers.filter((r) => r.type === 'underrepGeneralScientists')).toHaveLength(1);
    expect(a.scheme.reviewers.map((r) => r.type)).toEqual(['generalPopulation', 'underrepGeneralScientists']);
  });

  it('B is free, leaves the scheme alone, unlocks nothing and queues -4 then -6', () => {
    // As a first dodge: earlier dodges would make the losses bigger.
    const s = { ...atExpose(), dodges: 0 };
    const b = reducer(s, { type: 'choose', choice: 1 });
    expect(b.scheme).toEqual(s.scheme);
    expect(b.ideasUnlocked).toEqual(s.ideasUnlocked);
    expect(b.budget).toBe(s.budget);
    const trust = b.pending.filter((p) => p.kind === 'trust' && !s.pending.includes(p));
    expect(trust.map((p) => [p.year, (p as { delta: number }).delta]).sort()).toEqual([
      [4, -4],
      [5, -6],
    ]);
  });

  it('the delayed trust effects land when their year starts', () => {
    const s = atExpose();
    const a = reducer(s, { type: 'choose', choice: 0 });
    const due = a.pending.filter((p) => p.year === a.world.year && p.kind === 'trust');
    const { state: y4, landed } = applyPendingEffects(a);
    expect(due.some((p) => p.kind === 'trust' && p.delta === 4)).toBe(true);
    expect(landed).toEqual(due);
    expect(y4.publicTrust).toBe(a.publicTrust + due.reduce((t, p) => t + (p as { delta: number }).delta, 0));
  });

  it('say what they really changed when trust stops at 0 or 100', () => {
    const at = (publicTrust: number, deltas: number[]) =>
      applyPendingEffects({ world: { year: 4 }, publicTrust, budget: 0, pending: deltas.map((delta) => ({ year: 4, kind: 'trust' as const, delta })) });
    expect(at(3, [-7]).landed.map((e) => e.delta)).toEqual([-3]);
    expect(at(98, [4, -5])).toMatchObject({ state: { publicTrust: 95 }, landed: [{ delta: 2 }, { delta: -5 }] });
  });
});

/** A YearRecord with the fields the exposé reads; the rest are filler. */
function year(n: number, fundedEliteShare: number, poolNonEliteShare = 0.6, funded = 8): YearRecord {
  return {
    year: n, poolSize: 200, poolNonEliteShare,
    funded, cost: 8000, weeks: 6, quality: 6, diversity: 6,
    fundedEliteShare,
  };
}
const worldWith = (history: YearRecord[]): WorldState => ({ ...newWorld(), year: history.length + 1, history });
const expose = STORY_SCENARIOS.find((s) => s.id === 'eliteExpose')! as Required<StoryScenario>;
const { triggerEliteShare } = schemeConfig.story.eliteExpose;

describe('Elite-schools exposé comes from the simulation', () => {
  it('needs two years of history before it can fire', () => {
    expect(recentEliteShares(worldWith([year(1, 0.9)]))).toBeNull();
    expect(expose.trigger(worldWith([year(1, 0.9)]), 0)).toBe(false);
  });

  it('fires only when elite schools took a clear majority of recent grants', () => {
    expect(expose.trigger(worldWith([year(1, 0.75), year(2, 0.625)]), 0)).toBe(true);
    expect(expose.trigger(worldWith([year(1, 0.375), year(2, 0.5)]), 0)).toBe(false);
    // Exactly at the threshold counts.
    expect(expose.trigger(worldWith([year(1, triggerEliteShare), year(2, triggerEliteShare)]), 0)).toBe(true);
  });

  it('weights each year by how many grants it funded', () => {
    const r = recentEliteShares(worldWith([year(1, 1, 0.6, 2), year(2, 0.25, 0.6, 8)]))!;
    expect(r.grants).toBeCloseTo((2 + 2) / 10);
    expect(r.applications).toBeCloseTo(0.4);
  });

  it('is not due before its year, comes before any drawn scenario, and fires only once', () => {
    const skewed = [year(1, 0.75), year(2, 0.75)];
    expect(storyScenarioFor({ ...worldWith(skewed), year: 2 }, {})?.id).not.toBe('eliteExpose');
    for (const seed of [1, 2, 3]) expect(storyScenarioFor(worldWith(skewed), {}, seed)?.id).toBe('eliteExpose');
    expect(storyScenarioFor(worldWith(skewed), { eliteExpose: 1 })?.id).not.toBe('eliteExpose');
  });

  it('prints the real shares in the headline, dek and chart', () => {
    const live = expose.live(worldWith([year(1, 0.75, 0.55), year(2, 0.5, 0.65)]));
    expect(live.headline).toContain('63%'); // (6 + 4) / 16 = 62.5%
    expect(live.dek).toContain('40%'); // 1 − average non-elite share of applicants
    expect(live.chart?.kind).toBe('bars');
    if (live.chart?.kind === 'bars') {
      expect(live.chart.rows.map((r) => r.display)).toEqual(['40%', '63%']);
    }
  });

  it('the scenario screen shows those live numbers, not fixed ones', () => {
    const g = playToScenario(startGame(11), 'eliteExpose')!;
    const r = recentEliteShares(g.world)!;
    expect(scenarioView(g).headline).toContain(`${Math.round(r.grants * 100)}%`);
    expect(r.grants).toBeGreaterThanOrEqual(triggerEliteShare);
  });
});

describe('Elite-schools exposé with the starting scheme (many seeds)', () => {
  const SEEDS = Array.from({ length: 40 }, (_, i) => 100 + i);
  const reached = SEEDS.map((seed) => playToScenario(startGame(seed), 'eliteExpose'));

  it('fires in most games, because the starting panel really is narrow', () => {
    const fired = reached.filter((g) => g !== null).length;
    expect(fired / SEEDS.length).toBeGreaterThanOrEqual(0.8);
  });

  it('the redesign is affordable when the story breaks', () => {
    const games = reached.filter((g): g is NonNullable<typeof g> => g !== null);
    const affordable = games.filter((g) => !scenarioView(g).choices[0].disabled).length;
    expect(affordable / games.length).toBeGreaterThanOrEqual(0.9);
  });

  it('a real redesign lowers the elite share of later grants; silence does not', () => {
    const laterShare = (choice: 0 | 1) => {
      let total = 0, n = 0;
      for (const g0 of reached) {
        if (!g0) continue;
        let g = reducer(g0, { type: 'choose', choice });
        if (g.screen !== 'hub') continue;
        const from = g.world.history.length;
        for (let i = 0; i < 60 && g.screen !== 'results' && g.world.history.length < from + 3; i++) g = step(g);
        for (const r of g.world.history.slice(from)) {
          total += r.fundedEliteShare * r.funded;
          n += r.funded;
        }
      }
      return total / n;
    };
    const redesign = laterShare(0);
    const silence = laterShare(1);
    expect(redesign).toBeLessThan(silence - 0.06);
    expect(silence).toBeGreaterThanOrEqual(triggerEliteShare);
  });
});
