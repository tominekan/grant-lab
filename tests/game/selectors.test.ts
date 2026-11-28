import { describe, expect, it } from 'vitest';
import { IDEAS } from '../../src/content/ideas';
import { schemeConfig } from '../../src/sim/config';
import {
  hubView,
  ideaViews,
  missionViews,
  newsItems,
  outcomeView,
  resultsView,
  reviewerTypeViews,
  scenarioView,
} from '../../src/game/selectors';
import { reducer, type GameState } from '../../src/game/state';
import { playToEnd, playToScenario, startGame, step } from './playHelpers';

const proposal = (id: number) => ({
  id, trueQuality: 0.5, novelty: 0.5, elite: false, scores: [], resubmissions: 1, yearsWaiting: 1,
});

/** First outcome screen that follows a year with no scenario. */
function quietOutcome(seed = 1): GameState {
  let g = startGame(seed);
  for (let i = 0; i < 60; i++) {
    if (g.screen === 'outcome' && g.lastOutcome?.choice === null) return g;
    g = step(g);
  }
  throw new Error('no quiet year found');
}

const atExpose = () => playToScenario(startGame(1), 'eliteExpose')!;

describe('hubView', () => {
  it('mirrors the state', () => {
    const g = startGame(1, 'fairInclusive');
    const v = hubView(g);
    expect(v.year).toBe(g.world.year);
    expect(v.totalYears).toBe(schemeConfig.game.totalYears);
    expect(v.budget).toBe(g.budget);
    expect(v.publicTrust).toBe(g.publicTrust);
    expect(v.grantsFunded).toBe(g.grantsFunded);
    expect(v.schemeYearlyCost).toBe(g.schemeCost);
    expect(v.reviewerBlocks).toBe(g.scheme.reviewers.length);
    expect(v.mission?.id).toBe('fairInclusive');
    expect(v.ideasFound).toBe(g.ideasUnlocked.length);
    expect(v.ideasTotal).toBe(Object.keys(IDEAS).length);
    expect(v.upNext.length).toBeGreaterThan(0);
  });

  it('backlog is the number of proposals in limbo', () => {
    const g = startGame(1);
    const withBacklog = { ...g, world: { ...g.world, backlog: [proposal(1), proposal(2), proposal(3)] } };
    expect(hubView(withBacklog).backlog).toBe(3);
    expect(hubView(g).backlog).toBe(0);
  });

  it('has no last-year summary in year 1 and a string afterwards', () => {
    expect(hubView(startGame(1)).lastYearSummary).toBeNull();
    const g = reducer(quietOutcome(), { type: 'continue' });
    expect(g.screen).toBe('hub');
    expect(typeof hubView(g).lastYearSummary).toBe('string');
  });
});

describe('scenarioView', () => {
  it('shows two lettered choices for the exposé with a bars chart', () => {
    const g = atExpose();
    const v = scenarioView(g);
    // It fires the first year from 3 on that the history supports it.
    expect(v.year).toBeGreaterThanOrEqual(3);
    expect(v.choices.map((c) => c.letter)).toEqual(['A', 'B']);
    expect(v.choices[0].label).toBe('Redesign the process');
    expect(v.choices[1].label).toBe('Say nothing');
    expect(v.choices[1].costLabel).toBe('$0');
    expect(v.chart?.kind).toBe('bars');
    expect(v.headline.length).toBeGreaterThan(0);
    if (v.chart?.kind === 'bars') {
      expect(v.chart.rows.length).toBeGreaterThanOrEqual(2);
      for (const r of v.chart.rows) {
        expect(r.value).toBeGreaterThanOrEqual(0);
        expect(r.value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('enables both choices when affordable', () => {
    const v = scenarioView({ ...atExpose(), budget: 20_000 });
    expect(v.choices[0].disabled).toBe(false);
    expect(v.choices[1].disabled).toBe(false);
  });

  it('disables a choice that costs more than the budget and says why', () => {
    const v = scenarioView({ ...atExpose(), budget: 1000 });
    expect(v.choices[0].disabled).toBe(true);
    expect(v.choices[0].disabledReason).toBeTruthy();
    expect(v.choices[1].disabled).toBe(false);
  });
});

describe('outcomeView', () => {
  it('a quiet year has no choice letter and no idea', () => {
    const v = outcomeView(quietOutcome());
    expect(v.choiceLetter).toBeNull();
    expect(v.idea).toBeNull();
    expect(v.headline.length).toBeGreaterThan(0);
    expect(v.gameOver).toBe(false);
  });

  it('records the choice letter and the idea it unlocked', () => {
    const a = outcomeView(reducer(atExpose(), { type: 'choose', choice: 0 }));
    expect(a.choiceLetter).toBe('A');
    expect(a.idea?.id).toBe('prestigeNotExpertise');
    expect(a.idea?.unlocked).toBe(true);
    expect(a.ideasTotal).toBe(Object.keys(IDEAS).length);
    expect(a.changes.length).toBeGreaterThan(0);

    const b = outcomeView(reducer(atExpose(), { type: 'choose', choice: 1 }));
    expect(b.choiceLetter).toBe('B');
    expect(b.idea).toBeNull();
  });

  it('flags game over when trust hit 0', () => {
    const out = reducer({ ...atExpose(), publicTrust: 0 }, { type: 'choose', choice: 1 });
    expect(outcomeView(out).gameOver).toBe(true);
  });
});

describe('resultsView', () => {
  const end = playToEnd(startGame(3, 'reliable'));
  const v = resultsView(end);

  it('reports the outcome, years and grade', () => {
    expect(v.outcome).toBe(end.ended);
    expect(v.yearsPlayed).toBe(end.world.history.length);
    expect(v.totalYears).toBe(schemeConfig.game.totalYears);
    expect(v.mission.id).toBe('reliable');
    expect(v.grade).toMatch(/^[A-DF][+-]?$/);
    expect(v.rank.length).toBeGreaterThan(0);
    expect(v.grantsFunded).toBe(end.grantsFunded);
  });

  it('trust series starts at the starting trust and has one point per year plus one', () => {
    expect(v.trustSeries[0]).toBe(schemeConfig.game.startingTrust);
    expect(v.trustSeries).toHaveLength(v.yearsPlayed + 1);
    expect(v.trustSeries[v.trustSeries.length - 1]).toBe(end.publicTrust);
  });

  it('grades the other three missions', () => {
    expect(v.otherMissions).toHaveLength(3);
    expect(v.otherMissions.map((o) => o.mission.id).sort()).toEqual(['boldIdeas', 'fairInclusive', 'fastCheap']);
    for (const o of v.otherMissions) expect(o.grade).toMatch(/^[A-DF][+-]?$/);
  });

  it('lists the idea collection and averages', () => {
    expect(v.ideas.filter((i) => i.unlocked)).toHaveLength(end.ideasUnlocked.length);
    expect(v.averages.length).toBeGreaterThan(0);
  });
});

describe('missionViews', () => {
  const views = missionViews(startGame(1));

  it('has the four missions', () => {
    expect(views.map((m) => m.id).sort()).toEqual(['boldIdeas', 'fairInclusive', 'fastCheap', 'reliable']);
  });

  it('weights are 1-3 pips and nothing is labelled Trustworthiness', () => {
    for (const m of views) {
      expect(m.weights.length).toBeGreaterThan(0);
      for (const w of m.weights) expect([1, 2, 3]).toContain(w.pips);
    }
    expect(JSON.stringify(views)).not.toMatch(/trustworthiness/i);
    expect(views.some((m) => m.weights.some((w) => w.label === 'Public trust'))).toBe(true);
  });
});

describe('ideaViews', () => {
  it('marks only unlocked ideas', () => {
    const g = { ...startGame(1), ideasUnlocked: ['prestigeNotExpertise' as const] };
    const v = ideaViews(g);
    expect(v).toHaveLength(Object.keys(IDEAS).length);
    expect(v.filter((i) => i.unlocked).map((i) => i.id)).toEqual(['prestigeNotExpertise']);
  });
});

describe('reviewerTypeViews', () => {
  it('lists the five types with counts matching the scheme', () => {
    const g = startGame(1);
    const v = reviewerTypeViews(g);
    expect(v).toHaveLength(5);
    for (const t of v) {
      expect(t.inScheme).toBe(g.scheme.reviewers.filter((r) => r.type === t.type).length);
      const cfg = schemeConfig.blocks[t.type];
      expect([t.label, t.C, t.S, t.Q, t.D]).toEqual([cfg.label, cfg.C, cfg.S, cfg.Q, cfg.D]);
    }
    expect(v.find((t) => t.type === 'underrepRelevantExperts')?.tooltip).toBeTruthy();
  });
});

describe('newsItems', () => {
  it('is empty in year 1 and grows by one per played year', () => {
    expect(newsItems(startGame(1))).toEqual([]);
    const g = quietOutcome();
    const items = newsItems(g);
    expect(items).toHaveLength(g.world.history.length);
    expect(items[items.length - 1].year).toBe(g.world.year - 1);
  });
});
