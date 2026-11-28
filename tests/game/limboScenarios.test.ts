import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/sim/rng';
import type { Proposal } from '../../src/sim/types';
import { applyPendingEffects, nextLimboScenario, resolveLimboScenario } from '../../src/game/limboScenarios';
import { newGame, type GameState } from '../../src/game/state';

const waiting = (n: number): Proposal[] =>
  Array.from({ length: n }, (_, i) => ({
    id: i, trueQuality: 0.5, novelty: 0.5, elite: false, scores: [], resubmissions: 1, yearsWaiting: 1,
  }));

const withBacklog = (n: number, year = 3): GameState => {
  const g = newGame(1);
  return { ...g, world: { ...g.world, year, backlog: waiting(n) } };
};

describe('limbo scenarios', () => {
  it('fires "Stuck in review" when the backlog reaches 60', () => {
    expect(nextLimboScenario(withBacklog(59))).toBeNull();
    expect(nextLimboScenario(withBacklog(60))?.id).toBe('stuckInReview');
  });

  it('lottery clears the backlog, costs trust now and repays it next year', () => {
    const g = withBacklog(61);
    const after = resolveLimboScenario(g, 'stuckInReview', 0, makeRng(1));
    expect(after.grantsFunded).toBe(3);
    expect(after.world.backlog).toHaveLength(29);
    expect(after.publicTrust).toBe(g.publicTrust - 1);
    expect(after.ideasUnlocked).toContain('trustByResponding');
    const nextYear = applyPendingEffects({ ...after, world: { ...after.world, year: 4 } });
    expect(nextYear.publicTrust).toBe(g.publicTrust + 3);
  });

  it('an empty promise backfires and the scenario repeats once', () => {
    const g = withBacklog(80);
    const promised = resolveLimboScenario(g, 'stuckInReview', 1, makeRng(1));
    expect(promised.publicTrust).toBe(g.publicTrust + 2);
    const nextYear = applyPendingEffects({ ...promised, world: { ...promised.world, year: 4 } });
    expect(nextYear.publicTrust).toBe(g.publicTrust + 2 - 8);
    expect(nextYear.ideasUnlocked).toContain('voiceWithoutVote');
    expect(nextLimboScenario(nextYear)?.id).toBe('stuckInReview');

    const again = resolveLimboScenario(nextYear, 'stuckInReview', 1, makeRng(2));
    const year5 = applyPendingEffects({ ...again, world: { ...again.world, year: 5 } });
    expect(year5.forcedScenario).toBeNull();
    expect(nextLimboScenario(year5)).toBeNull();
  });
});
