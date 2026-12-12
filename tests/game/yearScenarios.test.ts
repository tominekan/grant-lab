import { describe, expect, it } from 'vitest';
import { IDEAS, type IdeaId } from '../../src/content/ideas';
import { STORY_SCENARIOS, storyScenarioFor } from '../../src/content/scenarios';
import { YEAR_SCENARIOS } from '../../src/content/yearScenarios';
import { LIMBO_SCENARIOS } from '../../src/game/limboScenarios';
import { changeScheme } from '../../src/game/schemeChanges';
import { hubView, outcomeView, scenarioView } from '../../src/game/selectors';
import { reducer, type GameState } from '../../src/game/state';
import { schemeConfig } from '../../src/sim/config';
import { DEFAULT_SCHEME, line, reviewer } from '../../src/sim/scheme';
import { FUNDED_ID, POOL_ID, type Scheme } from '../../src/sim/types';
import { averageOver } from '../helpers';
import { validateScheme } from '../../src/sim/validate';
import { newWorld } from '../../src/sim/world';
import { dodge, playToEnd, respond, run, startGame, step } from './playHelpers';

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** The scenarios a whole game showed, in order. */
function scenariosSeen(seed: number, pick: (id: string) => 0 | 1 = respond): string[] & { years: number } {
  let g = startGame(seed);
  const seen: string[] = [];
  for (let i = 0; i < 80 && g.screen !== 'results'; i++) {
    if (g.screen === 'scenario') seen.push(g.current!.id);
    g = step(g, pick);
  }
  return Object.assign(seen, { years: g.world.history.length });
}

/** Hub → the given story scenario, with nothing else fired before it. */
function at(id: string, year = 5): GameState {
  const g = startGame(3);
  const others = Object.fromEntries(STORY_SCENARIOS.filter((s) => s.id !== id).map((s) => [s.id, 1]));
  const s = reducer({ ...g, world: { ...g.world, year }, firedScenarios: others, budget: 20_000 }, { type: 'next' });
  expect(s.current).toEqual({ source: 'story', id });
  return s;
}

describe('every year brings a scenario', () => {
  it('one scenario every year played, none twice, whatever the player picks', () => {
    for (const seed of SEEDS.slice(0, 12))
      for (const pick of [respond, dodge]) {
        const seen = scenariosSeen(seed, pick);
        expect(seen.length).toBeGreaterThanOrEqual(seen.years);
        if (pick === respond) expect(seen.years).toBe(schemeConfig.game.totalYears);
        const story = seen.filter((id) => STORY_SCENARIOS.some((s) => s.id === id));
        expect(new Set(story).size).toBe(story.length);
      }
  });

  it('different games draw them in different orders', () => {
    const openings = new Set(SEEDS.map((seed) => scenariosSeen(seed).slice(0, 3).join()));
    expect(openings.size).toBeGreaterThan(10);
  });

  it('there are always enough left for the years remaining', () => {
    for (let year = 1; year <= schemeConfig.game.totalYears; year++) {
      const due = YEAR_SCENARIOS.filter((s) => s.year <= year).length;
      expect(due).toBeGreaterThanOrEqual(year);
    }
  });
});

describe('scenario content', () => {
  it('each has unique ids, two choices and two outcomes, and teaches an idea from its answer', () => {
    const ids = STORY_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of YEAR_SCENARIOS) {
      expect(s.choices).toHaveLength(2);
      expect(s.outcomes).toHaveLength(2);
      expect(s.ideas[s.answers]).not.toBeNull();
      expect(s.ideas[s.answers === 0 ? 1 : 0]).toBeNull();
    }
  });

  it('the answer is sometimes A and sometimes B', () => {
    const a = YEAR_SCENARIOS.filter((s) => s.answers === 0).length;
    expect(a).toBeGreaterThanOrEqual(4);
    expect(YEAR_SCENARIOS.length - a).toBeGreaterThanOrEqual(4);
  });

  it('dodging looks no worse at first, and costs trust later', () => {
    for (const s of YEAR_SCENARIOS) {
      const r = s.answers;
      const d = r === 0 ? 1 : 0;
      const total = (i: 0 | 1) => s.trustNow[i] + s.trustLater[i].reduce((t, [, x]) => t + x, 0);
      expect(s.trustNow[d]).toBeGreaterThanOrEqual(s.trustNow[r]);
      expect(total(r)).toBeGreaterThan(0);
      expect(total(d)).toBeLessThan(0);
    }
  });

  it('all 14 ideas can be found, and nothing unlocks an unknown idea', () => {
    expect(Object.keys(IDEAS)).toHaveLength(14);
    const reachable = new Set<IdeaId>(STORY_SCENARIOS.flatMap((s) => s.ideas.filter((i): i is IdeaId => i !== null)));
    // The limbo scenarios unlock these three (src/game/limboScenarios.ts).
    for (const id of ['trustByResponding', 'voiceWithoutVote', 'feedbackBeatsFlatNo'] as const) reachable.add(id);
    expect([...reachable].sort()).toEqual(Object.keys(IDEAS).sort());
    expect(LIMBO_SCENARIOS).toHaveLength(4);
    const numbers = Object.values(IDEAS).map((i) => i.number);
    expect(new Set(numbers).size).toBe(14);
  });

  it('never names an author or uses an emoji', () => {
    const text = JSON.stringify(YEAR_SCENARIOS);
    expect(text).not.toMatch(/Douglas|Longino|Schipani|Santana|Branch|et al/);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('what the choices do', () => {
  it('a gift shows as money received, and adds to the budget', () => {
    const s = at('donor');
    expect(scenarioView(s).choices[0].costLabel).toBe('+$6k');
    const a = reducer(s, { type: 'choose', choice: 0 });
    expect(a.lastOutcome!.choiceCost).toBe(-6000);
    expect(a.budget).toBe(s.budget + 6000 - a.lastOutcome!.cost + schemeConfig.budget.yearlyIncome);
    expect(a.scheme.reviewers.every((r) => r.type === 'relevantExperts')).toBe(true);
    expect(outcomeView(a).changes[0]!.note).toMatch(/\$6k received/);
  });

  it('a budget cut lands over the next two years, and the outcome says where it came from', () => {
    const s = at('budgetCut');
    let g = run(s, { type: 'choose', choice: 1 }, { type: 'continue' }, { type: 'continue' });
    const before = g.budget;
    // Every other scenario has fired, so the next year is quiet and goes straight to its outcome.
    g = reducer(g, { type: 'next' });
    const o = g.lastOutcome!;
    expect(o.budgetBefore).toBe(before);
    expect(o.carriedBudget).toBe(-3000);
    expect(g.budget).toBe(before - 3000 - o.cost + schemeConfig.budget.yearlyIncome);
    expect(outcomeView(g).changes[0]!.note).toMatch(/^−\$3k from an earlier decision/);
  });

  it('delayed trust is shown on the outcome as coming from earlier choices', () => {
    const s = at('splitPanel');
    let g = run(s, { type: 'choose', choice: 1 }, { type: 'continue' }, { type: 'continue' });
    const hubTrust = g.publicTrust;
    g = run(g, { type: 'next' }, { type: 'choose', choice: 0 });
    const trust = outcomeView(g).changes[1]!;
    expect(trust.detail.startsWith(`${hubTrust} →`)).toBe(true);
    expect(trust.note).toMatch(/−6 from earlier choices/);
  });

  it('the community choice brings in more applicants from outside the elite schools', () => {
    const a = reducer(at('localKnowledge'), { type: 'choose', choice: 0 });
    expect(a.world.nonEliteMultiplier).toEqual({ value: 1.15, fromYear: a.world.year, untilYear: a.world.year + 1 });
  });
});

describe('dodging again', () => {
  it('makes each later dodge’s delayed losses bigger, and leaves gains alone', () => {
    const s = at('splitPanel');
    const losses = (dodges: number) =>
      reducer({ ...s, dodges }, { type: 'choose', choice: 1 }).pending.filter((p) => !s.pending.includes(p));
    expect(losses(0)).toEqual([{ year: s.world.year + 1, kind: 'trust', delta: -6 }]);
    expect(losses(2)).toEqual([{ year: s.world.year + 1, kind: 'trust', delta: Math.round(-6 * (1 + 2 * schemeConfig.story.dodgeEscalation)) }]);
    expect(reducer({ ...s, dodges: 4 }, { type: 'choose', choice: 0 }).pending.filter((p) => !s.pending.includes(p))).toEqual([
      { year: s.world.year + 1, kind: 'trust', delta: 4 },
    ]);
    expect(reducer(s, { type: 'choose', choice: 1 }).dodges).toBe(s.dodges + 1);
    expect(reducer(s, { type: 'choose', choice: 0 }).dodges).toBe(s.dodges);
  });
});

describe('scheme changes', () => {
  const twoStage: Scheme = {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'underrepRelevantExperts', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 'many'),
      line('r1', 'reviewed', 'r2', 'best', 'few'),
      line('r2', 'reviewed', FUNDED_ID, 'best'),
      line('r1', 'turnedDown', FUNDED_ID, 'everyone'),
    ],
    grantSlots: 8,
  };

  it('always leave a valid scheme', () => {
    for (const change of ['swapInUnderrepresented', 'expertsOnly', 'lotteryFinalPick', 'publicVote'] as const)
      for (const s of [DEFAULT_SCHEME, twoStage]) expect(validateScheme(changeScheme(s, change)).errors).toEqual([]);
  });

  it('a lottery for the last step only changes Best lines into Funded', () => {
    const s = changeScheme(twoStage, 'lotteryFinalPick');
    expect(s.lines.map((l) => l.kind)).toEqual(['lottery', 'best', 'lottery', 'everyone']);
  });

  it('a public vote puts a General Population block before Funded, reading a long shortlist', () => {
    const s = changeScheme(DEFAULT_SCHEME, 'publicVote');
    const pub = s.reviewers.at(-1)!;
    expect(pub).toMatchObject({ type: 'generalPopulation', column: 3 });
    expect(s.lines.find((l) => l.from === 'r2')).toMatchObject({ to: pub.id, kind: 'best', size: 'many' });
    expect(s.lines.find((l) => l.from === pub.id)).toMatchObject({ to: FUNDED_ID, kind: 'best' });
    expect(s.lines.filter((l) => l.to === FUNDED_ID)).toHaveLength(1);
  });
});

describe('experts only', () => {
  const cost = (s: Scheme) => averageOver(s, (r) => r.cost);

  it('draws lots for what experts read, because they cannot afford to read everyone', () => {
    const s = changeScheme(DEFAULT_SCHEME, 'expertsOnly');
    expect(s.reviewers.every((r) => r.type === 'relevantExperts')).toBe(true);
    expect(s.lines.find((l) => l.from === POOL_ID)).toMatchObject({ kind: 'lottery', size: 'some' });
    expect(cost(s)).toBeLessThanOrEqual(schemeConfig.budget.yearlyIncome);
  });

  const twoStageFew: Scheme = {
    reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'generalPopulation', 2)],
    lines: [
      line(POOL_ID, 'out', 'r1', 'lottery', 'few'),
      line('r1', 'reviewed', 'r2', 'everyone'),
      line('r2', 'reviewed', FUNDED_ID, 'best'),
    ],
    grantSlots: 8,
  };

  it('leaves a short draw from the pool, and every later line, alone', () => {
    expect(changeScheme(twoStageFew, 'expertsOnly').lines).toEqual(twoStageFew.lines);
  });
});

describe('the starting scheme and budget', () => {
  const shortlist = (size: 'some' | 'many'): Scheme => ({
    ...DEFAULT_SCHEME,
    lines: DEFAULT_SCHEME.lines.map((l) => (l.from === 'r1' ? { ...l, size } : l)),
  });
  const { yearlyIncome, startingBudget } = schemeConfig.budget;

  it('reads every application, within a year’s income', () => {
    expect(averageOver(DEFAULT_SCHEME, (r) => r.reviewedBy.r1!)).toBe(200);
    expect(averageOver(DEFAULT_SCHEME, (r) => r.cost)).toBeLessThan(yearlyIncome);
  });

  it('a longer expert shortlist is better, but costs more than a year brings in', () => {
    const cost = (s: Scheme) => averageOver(s, (r) => r.cost);
    const quality = (s: Scheme) => averageOver(s, (r) => r.quality);
    expect(quality(shortlist('some'))).toBeGreaterThan(quality(DEFAULT_SCHEME));
    expect(cost(shortlist('some'))).toBeGreaterThan(yearlyIncome);
    expect(cost(shortlist('many'))).toBeGreaterThan(startingBudget);
  });
});

describe('a scheme the fund cannot afford', () => {
  it('blocks Next and says why on the hub', () => {
    const g = { ...startGame(1), budget: 1000 };
    expect(hubView(g).cantAfford).toBe(true);
    expect(reducer(g, { type: 'next' })).toBe(g);
    expect(hubView(startGame(1)).cantAfford).toBe(false);
  });
});

describe('core asymmetry across every scenario', () => {
  const trustAt = (g: GameState, year: number) => g.trustHistory[Math.min(year, g.trustHistory.length) - 1] ?? g.publicTrust;
  const responding = SEEDS.map((seed) => playToEnd(startGame(seed), respond));
  const dodging = SEEDS.map((seed) => playToEnd(startGame(seed), dodge));

  it('dodging keeps up with responding in the first year', () => {
    expect(mean(dodging.map((g) => trustAt(g, 1)))).toBeGreaterThanOrEqual(mean(responding.map((g) => trustAt(g, 1))));
  });

  it('responding ends far ahead, and every responding game survives', () => {
    expect(mean(responding.map((g) => g.publicTrust))).toBeGreaterThan(mean(dodging.map((g) => g.publicTrust)) + 20);
    expect(responding.every((g) => g.ended === 'won')).toBe(true);
  });

  it('dodging every time usually closes the foundation, but not always', () => {
    const lost = dodging.filter((g) => g.ended === 'lost').length / dodging.length;
    expect(lost).toBeGreaterThan(0.3);
    expect(lost).toBeLessThan(1);
  });

  it('a new world draws the first scenario from the year-1 ones', () => {
    expect(storyScenarioFor(newWorld(), {}, 9)!.year).toBe(1);
  });
});
