import { describe, expect, it } from 'vitest';
import { gradeRun } from '../../src/game/grade';
import type { Mission } from '../../src/game/state';
import type { YearRecord } from '../../src/sim/world';

const rec = (year: number, over: Partial<YearRecord> = {}): YearRecord => ({
  year,
  poolSize: 200,
  poolNonEliteShare: 0.6,
  droppedElite: 0,
  droppedNonElite: 0,
  backlogAfter: 0,
  funded: 8,
  resubmitFunded: 0,
  starResubmitFunded: false,
  cost: 8000,
  weeks: 10,
  quality: 6,
  diversity: 6,
  fundedEliteShare: 0.4,
  ...over,
});

const run = (over: Partial<YearRecord> = {}, trust = 70, ended: 'won' | 'lost' = 'won') => ({
  history: Array.from({ length: 10 }, (_, i) => rec(i + 1, over)),
  trustHistory: Array.from({ length: 10 }, () => trust),
  ended,
});

const LETTER = /^(A\+|A|A-|B\+|B|B-|C\+|C|C-|D\+|D|D-|F)$/;
const ORDER = ['F', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];
const missions: Mission[] = ['fastCheap', 'reliable', 'boldIdeas', 'fairInclusive'];

describe('gradeRun', () => {
  it('returns a 0-100 score, a letter and a rank', () => {
    for (const m of missions) {
      const g = gradeRun(run(), m);
      expect(g.score).toBeGreaterThanOrEqual(0);
      expect(g.score).toBeLessThanOrEqual(100);
      expect(g.letter).toMatch(LETTER);
      expect(g.rank.length).toBeGreaterThan(0);
    }
  });

  it('letters rise with score', () => {
    const lo = gradeRun(run({ quality: 2, diversity: 2 }, 20), 'reliable');
    const hi = gradeRun(run({ quality: 9, diversity: 9 }, 90), 'reliable');
    expect(hi.score).toBeGreaterThan(lo.score);
    expect(ORDER.indexOf(hi.letter)).toBeGreaterThan(ORDER.indexOf(lo.letter));
  });

  it('better quality raises the score of a reliable mission', () => {
    const a = gradeRun(run({ quality: 4 }), 'reliable').score;
    const b = gradeRun(run({ quality: 8 }), 'reliable').score;
    expect(b).toBeGreaterThan(a);
  });

  it('higher public trust raises the score', () => {
    expect(gradeRun(run({}, 90), 'reliable').score).toBeGreaterThan(gradeRun(run({}, 40), 'reliable').score);
  });

  it('diversity matters more for bold-ideas and fair-inclusive than for reliable', () => {
    const gain = (m: Mission) => gradeRun(run({ diversity: 9 }), m).score - gradeRun(run({ diversity: 3 }), m).score;
    expect(gain('boldIdeas')).toBeGreaterThan(gain('reliable'));
    expect(gain('fairInclusive')).toBeGreaterThan(gain('reliable'));
  });

  it('speed and cost matter more for fast-and-cheap than for reliable', () => {
    const lean = run({ weeks: 4, cost: 3000 });
    const heavy = run({ weeks: 30, cost: 15000 });
    const gap = (m: Mission) => gradeRun(lean, m).score - gradeRun(heavy, m).score;
    expect(gap('fastCheap')).toBeGreaterThan(gap('reliable'));
  });

  it('the same run can score differently under different missions', () => {
    const lopsided = run({ quality: 9, diversity: 2, weeks: 30, cost: 15000 });
    const scores = new Set(missions.map((m) => gradeRun(lopsided, m).score));
    expect(scores.size).toBeGreaterThan(1);
  });

  it('a lost game never grades above D', () => {
    const perfect = run({ quality: 10, diversity: 10, weeks: 2, cost: 1000 }, 100, 'lost');
    for (const m of missions) {
      const g = gradeRun(perfect, m);
      expect(ORDER.indexOf(g.letter)).toBeLessThanOrEqual(ORDER.indexOf('D'));
    }
  });

  it('copes with a game lost after only a few years', () => {
    const short = { history: [rec(1), rec(2)], trustHistory: [40, 0], ended: 'lost' as const };
    const g = gradeRun(short, 'reliable');
    expect(g.letter).toMatch(LETTER);
    expect(Number.isFinite(g.score)).toBe(true);
  });
});
