import { describe, expect, it } from 'vitest';
import { IDEAS } from '../../src/content/ideas';
import { schemeConfig } from '../../src/sim/config';
import {
  hubView,
  ideaViews,
  outcomeView,
  resultsView,
  scenarioView,
} from '../../src/game/selectors';
import { reducer } from '../../src/game/state';
import { playToEnd, playToScenario, startGame } from './playHelpers';

const atExpose = () => playToScenario(startGame(1), 'eliteExpose')!;

describe('hubView', () => {
  it('mirrors the state', () => {
    const g = startGame(1);
    const v = hubView(g);
    expect(v.year).toBe(g.world.year);
    expect(v.totalYears).toBe(schemeConfig.game.totalYears);
    expect(v.budget).toBe(g.budget);
    expect(v.publicTrust).toBe(g.publicTrust);
    expect(v.schemeYearlyCost).toBe(g.schemeCost);
    expect(v.reviewerBlocks).toBe(g.scheme.reviewers.length);
    expect(v.ideasFound).toBe(g.ideasUnlocked.length);
    expect(v.ideasTotal).toBe(Object.keys(IDEAS).length);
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
  it('shows the headline, the choice and the idea it unlocked', () => {
    const a = outcomeView(reducer(atExpose(), { type: 'choose', choice: 0 }));
    expect(a.choiceLabel).toBe('Redesign the process');
    expect(a.headline).toMatch(/too narrow/);
    expect(a.idea?.id).toBe('prestigeNotExpertise');
    expect(a.idea?.unlocked).toBe(true);
    expect(a.ideasTotal).toBe(Object.keys(IDEAS).length);
    expect(a.changes.map((c) => c.label)).toEqual(['Public trust', 'Budget']);
    const { trustBefore, trustAfter } = reducer(atExpose(), { type: 'choose', choice: 0 }).lastOutcome!;
    expect(a.changes[0]!.bar).toEqual({ before: trustBefore, after: trustAfter });

    const b = outcomeView(reducer(atExpose(), { type: 'choose', choice: 1 }));
    expect(b.idea).toBeNull();
    // Free, so there is no budget row.
    expect(b.changes.map((c) => c.label)).toEqual(['Public trust']);
  });

  it('leads to the results when trust hit 0', () => {
    const out = reducer({ ...atExpose(), publicTrust: 0 }, { type: 'choose', choice: 1 });
    expect(outcomeView(out).lastScreen).toBe(true);
    expect(outcomeView(reducer(atExpose(), { type: 'choose', choice: 1 })).lastScreen).toBe(false);
  });
});

describe('resultsView', () => {
  const end = playToEnd(startGame(3));
  const v = resultsView(end);

  it('reports the outcome, years and grade', () => {
    expect(v.outcome).toBe(end.ended);
    expect(v.yearsPlayed).toBe(end.world.history.length);
    expect(v.totalYears).toBe(schemeConfig.game.totalYears);
    expect(v.grade).toMatch(/^[A-DF][+-]?$/);
    expect(v.rank.length).toBeGreaterThan(0);
  });

  it('trust series starts at the starting trust and has one point per year plus one', () => {
    expect(v.trustSeries[0]).toBe(schemeConfig.game.startingTrust);
    expect(v.trustSeries).toHaveLength(v.yearsPlayed + 1);
    expect(v.trustSeries[v.trustSeries.length - 1]).toBe(end.publicTrust);
  });

  it('lists the idea collection and averages', () => {
    expect(v.ideas.filter((i) => i.unlocked)).toHaveLength(end.ideasUnlocked.length);
    expect(v.averages.length).toBeGreaterThan(0);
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
