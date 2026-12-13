import { afterEach, describe, expect, it, vi } from 'vitest';
import { STORY_SCENARIOS } from '../../src/content/scenarios';
import { brokenPromises, changeKeepingPromises, keepsPromise, promiseName, type SchemePromise } from '../../src/game/promises';
import { changeScheme, type SchemeChange } from '../../src/game/schemeChanges';
import { hubView, scenarioView, yearReviewView } from '../../src/game/selectors';
import { loadGame, reducer, saveGame, type GameState } from '../../src/game/state';
import { schemeConfig } from '../../src/sim/config';
import { DEFAULT_SCHEME, line, reviewer } from '../../src/sim/scheme';
import { FUNDED_ID, POOL_ID, type ReviewerType, type Scheme } from '../../src/sim/types';
import { validateScheme } from '../../src/sim/validate';
import { landed, run, startGame } from './playHelpers';

const { years, sureThingsCut } = schemeConfig.story.promises;
const breakTrust: Record<SchemeChange, readonly number[]> = schemeConfig.story.promises.breakTrust;
const CHANGES = Object.keys(breakTrust) as SchemeChange[];
/** Promises that cost trust to break; the others cost money. */
const TRUST = CHANGES.filter((c) => breakTrust[c].length > 0);

/** The scenario that makes each promise, and the choice that does. */
const source = (change: SchemeChange) => {
  const story = STORY_SCENARIOS.find((s) => s.effects.some((e) => e.some((x) => x.kind === 'scheme' && x.change === change)))!;
  const choice = story.effects[0].some((e) => e.kind === 'scheme' && e.change === change) ? 0 : 1;
  return { story, choice: choice as 0 | 1 };
};

/** A game in year `year` with the reviews done and this story on screen. */
function at(id: string, from: GameState = startGame(3), year = 5): GameState {
  const base = { ...from, world: { ...from.world, year }, budget: 40_000, screen: 'hub' as const, publicTrust: 70 };
  return { ...run(base, { type: 'next' }), screen: 'scenario', current: { id } };
}

const choose = (change: SchemeChange, from?: GameState, year?: number) => {
  const { story, choice } = source(change);
  return reducer(at(story.id, from, year), { type: 'choose', choice });
};
const save = (g: GameState, scheme: Scheme) => reducer(g, { type: 'saveScheme', scheme });
const quietNext = (g: GameState) => reducer(g, { type: 'next' });
const toHub = (g: GameState): GameState => ({ ...g, screen: 'hub' });

describe('making a promise', () => {
  it.each(CHANGES)('%s: the choice keeps its own promise for two years of reviews', (change) => {
    const g = choose(change);
    expect(g.promises).toEqual([expect.objectContaining({ change, until: g.world.year + years - 1 })]);
    expect(hubView(g).brokenPromises).toEqual([]);
    const after1 = quietNext(g);
    expect(after1.promises).toHaveLength(1);
    expect(quietNext(toHub(after1)).promises).toEqual([]);
  });

  it('a choice that leaves the scheme alone promises nothing', () => {
    for (const change of CHANGES) {
      const { story, choice } = source(change);
      const other = choice === 0 ? 1 : 0;
      const promises = story.effects[other].filter((e) => e.kind === 'scheme').length;
      expect(reducer(at(story.id), { type: 'choose', choice: other }).promises).toHaveLength(promises);
    }
  });

  it('every choice that changes the scheme says how long to keep it, while there are reviews left', () => {
    const keep = (change: SchemeChange, year: number) => {
      const { story, choice } = source(change);
      return scenarioView(at(story.id, undefined, year)).choices[choice].keep;
    };
    for (const change of CHANGES) expect(keep(change, 5)).toBe('You have to keep this change for two years.');
    expect(keep('publicVote', 9)).toBe('You have to keep this change for a year.');
    expect(keep('publicVote', 10)).toBeUndefined();
    expect(scenarioView(at('splitPanel')).choices.map((c) => c.keep)).toEqual([undefined, undefined]);
  });

  it('never runs past the last year', () => {
    expect(choose('lotteryFinalPick', undefined, 9).promises[0]!.until).toBe(10);
  });
});

describe('breaking a promise', () => {
  it.each(CHANGES)('%s: the hub warns as soon as the old scheme is saved, and stops once it is fixed', (change) => {
    const g = choose(change);
    const undone = save(g, DEFAULT_SCHEME);
    expect(hubView(undone).brokenPromises).toEqual([
      { name: promiseName(change), rule: expect.stringContaining(`until the end of year ${g.promises[0]!.until}`) },
    ]);
    // Trying it out is free: nothing is lost before Next.
    expect(undone).toMatchObject({ publicTrust: g.publicTrust, pending: g.pending, dodges: g.dodges });
    expect(hubView(save(undone, g.scheme)).brokenPromises).toEqual([]);
  });

  it.each(TRUST)('%s: costs trust once, cancels the gains to come, and counts as a dodge', (change) => {
    const g = choose(change);
    const next = quietNext(save(g, DEFAULT_SCHEME));
    expect(landed(next, 'trust')).toBe(breakTrust[change][0]);
    expect(next.dodges).toBe(1);
    expect(next.promises).toEqual([]);
    expect(hubView(next).brokenPromises).toEqual([]);
    expect(next.pending.map((p) => p.delta)).toEqual(breakTrust[change].slice(1));
    expect(landed(next, 'budget')).toBe(0);
  });

  it('keeps gains that already landed when broken in the second year', () => {
    const g = choose('swapInUnderrepresented');
    const kept = quietNext(g);
    expect(landed(kept, 'trust')).toBe(4);
    const broken = quietNext(save(toHub(kept), DEFAULT_SCHEME));
    expect(landed(broken, 'trust')).toBe(breakTrust.swapInUnderrepresented[0]);
  });

  it('losses grow with earlier dodges, like any other dodge', () => {
    const g = { ...choose('publicVote'), dodges: 3 };
    const next = quietNext(save(g, DEFAULT_SCHEME));
    expect(landed(next, 'trust')).toBe(Math.round(breakTrust.publicVote[0]! * (1 + 3 * schemeConfig.story.dodgeEscalation)));
  });

  it('the donor takes back the whole gift, and the trust losses still land', () => {
    const g = choose('expertsOnly');
    const next = quietNext(save(g, DEFAULT_SCHEME));
    expect(landed(next, 'budget')).toBe(-6000);
    expect(landed(next, 'trust')).toBe(-3);
    expect(next.dodges).toBe(g.dodges);
    expect(next.budget).toBe(g.budget - 6000 - next.lastYear!.cost + schemeConfig.budget.yearlyIncome);
  });

  it('spending the gift first does not save it: the rest comes out of the year’s income', () => {
    const g = save(choose('expertsOnly'), DEFAULT_SCHEME);
    const poor = { ...g, budget: g.schemeCost + 500 };
    const next = quietNext(poor);
    expect(next.budget).toBe(poor.budget - 6000 - next.lastYear!.cost + schemeConfig.budget.yearlyIncome);
    expect(next.budget).toBeGreaterThan(0);
  });

  it('lawmakers promised sure things cut the budget for two years instead', () => {
    const g = choose('sureThings');
    const next = quietNext(save(g, DEFAULT_SCHEME));
    expect(landed(next, 'budget')).toBe(sureThingsCut[0]);
    expect(next.pending.filter((p) => p.kind === 'budget').map((p) => p.delta)).toEqual([sureThingsCut[1]]);
    expect(next.dodges).toBe(g.dodges);
  });

  it('the senator’s money comes only in years you keep to her terms', () => {
    const g = choose('fewBigGrants');
    expect(landed(quietNext(save(g, DEFAULT_SCHEME)), 'budget')).toBe(0);
    const kept = quietNext(g);
    expect(landed(kept, 'budget')).toBe(2000);
    const broken = quietNext(save(toHub(kept), DEFAULT_SCHEME));
    expect(landed(broken, 'budget')).toBe(0);
    expect(broken.pending.some((p) => p.kind === 'budget')).toBe(false);
  });

  it.each(CHANGES)('%s: the reviews name the promise that was broken', (change) => {
    const [, , trust, budget] = yearReviewView(quietNext(save(choose(change), DEFAULT_SCHEME))).stats;
    const note = `from breaking ${promiseName(change)}`;
    expect(trust!.note ?? '').toEqual(TRUST.includes(change) ? expect.stringContaining(`−${-breakTrust[change][0]!} ${note}`) : expect.not.stringContaining(note));
    const paid = { expertsOnly: '−$6k', sureThings: '−$3k' }[change as string];
    expect(budget!.note).toEqual(paid ? expect.stringContaining(`${paid} ${note}`) : expect.not.stringContaining(note));
  });

  it('is free once the promise has run out', () => {
    const g = quietNext(toHub(quietNext(choose('lotteryFinalPick'))));
    const later = quietNext(save(toHub(g), DEFAULT_SCHEME));
    expect(landed(later, 'trust')).toBe(0);
    expect(later.dodges).toBe(0);
  });

  it('always ends up worse than never having promised', () => {
    const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
    for (const change of TRUST) {
      const { story, choice } = source(change);
      const other = choice === 0 ? 1 : 0;
      const never = story.trustNow[other] + sum(story.trustLater[other].map(([, d]) => d));
      expect(story.trustNow[choice] + sum(breakTrust[change])).toBeLessThan(never);
    }
  });
});

describe('what keeps a promise', () => {
  const two = (a: ReviewerType, b: ReviewerType): Scheme => ({
    reviewers: [reviewer('r1', a, 1), reviewer('r2', b, 2)],
    lines: [line(POOL_ID, 'out', 'r1', 'everyone'), line('r1', 'passed', 'r2', 'best'), line('r2', 'passed', FUNDED_ID, 'best')],
    grantSlots: 8,
  });

  it('public vote: no line into Funded may go around the public', () => {
    const s = two('relevantExperts', 'generalPopulation');
    expect(keepsPromise(s, 'publicVote')).toBe(true);
    expect(keepsPromise({ ...s, lines: [...s.lines, line('r1', 'turnedDown', FUNDED_ID, 'lottery')] }, 'publicVote')).toBe(false);
    expect(keepsPromise(two('generalPopulation', 'relevantExperts'), 'publicVote')).toBe(false);
  });

  it('redesign: an underrepresented block counts only if it leads to Funded', () => {
    const s = two('underrepGeneralScientists', 'relevantExperts');
    expect(keepsPromise(s, 'swapInUnderrepresented')).toBe(true);
    const deadEnd: Scheme = {
      ...s,
      lines: [line(POOL_ID, 'out', 'r1', 'lottery'), line(POOL_ID, 'out', 'r2', 'lottery'), line('r2', 'passed', FUNDED_ID, 'best')],
    };
    expect(keepsPromise(deadEnd, 'swapInUnderrepresented')).toBe(false);
  });

  it('everything the promise does not mention can still be edited', () => {
    const g = choose('lotteryFinalPick');
    const edited: Scheme = { ...g.scheme, grantSlots: 5, reviewers: g.scheme.reviewers.map((r) => ({ ...r, type: 'generalScientists' })) };
    expect(hubView(save(g, edited)).brokenPromises).toEqual([]);
  });
});

describe('promises that meet', () => {
  const promise = (change: SchemeChange): SchemePromise => ({ change, until: 9, gift: 0 });
  // The gift allows only experts, and sure things only a few grants. The senator's two choices are never both made.
  const CLASH = new Set(
    [['expertsOnly', 'publicVote'], ['expertsOnly', 'swapInUnderrepresented'], ['expertsOnly', 'outsideCheck'], ['sureThings', 'manySmallGrants']].flatMap(
      ([a, b]) => [`${a}>${b}`, `${b}>${a}`],
    ),
  );
  const SENATOR = ['fewBigGrants', 'manySmallGrants'];
  const publicOnly: Scheme = {
    reviewers: [reviewer('r1', 'generalPopulation')],
    lines: [line(POOL_ID, 'out', 'r1', 'everyone'), line('r1', 'passed', FUNDED_ID, 'best')],
    grantSlots: 8,
  };

  it('only real conflicts break an earlier one; the game never does it by accident', () => {
    for (const start of [DEFAULT_SCHEME, publicOnly])
      for (const first of CHANGES)
        for (const second of CHANGES.filter((c) => c !== first && !(SENATOR.includes(c) && SENATOR.includes(first)))) {
          const s = changeKeepingPromises(changeScheme(start, first), second, [promise(first)]);
          const name = `${first}>${second}`;
          expect(validateScheme(s).errors, name).toEqual([]);
          expect(keepsPromise(s, second), name).toBe(true);
          expect(keepsPromise(s, first), name).toBe(!CLASH.has(name));
        }
  });

  it('keeps both a lottery and a public vote through a redesign', () => {
    const both = [promise('lotteryFinalPick'), promise('publicVote')];
    let s = changeKeepingPromises(publicOnly, 'lotteryFinalPick', []);
    s = changeKeepingPromises(s, 'publicVote', both.slice(0, 1));
    s = changeKeepingPromises(s, 'swapInUnderrepresented', both);
    expect(validateScheme(s).errors).toEqual([]);
    expect(brokenPromises({ scheme: s, promises: [...both, promise('swapInUnderrepresented')] })).toEqual([]);
  });

  it('every promise made by responding can be kept at once, in any order', () => {
    const rest = TRUST;
    for (const start of [DEFAULT_SCHEME, publicOnly])
      for (let turn = 0; turn < rest.length; turn++)
        for (const order of [[...rest.slice(turn), ...rest.slice(0, turn)], [...rest.slice(turn), ...rest.slice(0, turn)].reverse()]) {
          let s = start;
          const made: SchemePromise[] = [];
          for (const c of order) {
            s = changeKeepingPromises(s, c, made);
            made.push(promise(c));
            expect(validateScheme(s).errors, order.join()).toEqual([]);
            expect(brokenPromises({ scheme: s, promises: made }).map((p) => p.change), order.join()).toEqual([]);
          }
        }
  });

  it('outside checkers come before a public vote, so the public keeps the last word', () => {
    const s = changeKeepingPromises(changeScheme(DEFAULT_SCHEME, 'publicVote'), 'outsideCheck', [promise('publicVote')]);
    expect([...s.reviewers].sort((a, b) => a.column - b.column).map((r) => r.type)).toEqual([
      'generalPopulation', 'relevantExperts', 'generalScientists', 'generalPopulation',
    ]);
  });

  it('a choice that clashes says so, and breaks the old promise for good', () => {
    const gift = choose('expertsOnly');
    const s = at('eliteExpose', gift, gift.world.year);
    const [a, b] = scenarioView(s).choices;
    expect(a.warnings).toEqual(['Breaks your deal with the donor, who takes back the $6k.']);
    expect(b.warnings).toEqual([]);
    const g = reducer(s, { type: 'choose', choice: 0 });
    expect(g.promises.map((p) => p.change)).toEqual(['swapInUnderrepresented']);
    expect(hubView(g).brokenPromises).toEqual([]);
    expect(landed(quietNext(g), 'budget')).toBe(-6000);
  });

  it('a choice with no promise to break has no warning', () => {
    for (const { story } of CHANGES.map(source))
      for (const c of scenarioView(at(story.id)).choices) expect(c.warnings).toEqual([]);
  });
});

describe('saved games', () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
  };

  it('remember promises', () => {
    store();
    const g = choose('publicVote');
    saveGame(g);
    expect(loadGame()).toEqual(g);
  });
});
