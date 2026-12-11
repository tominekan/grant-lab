import { describe, expect, it } from 'vitest';
import { gradeRun } from '../../src/game/grade';
import { schemeConfig } from '../../src/sim/config';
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

describe('gradeRun', () => {
  it('returns a 0-100 score, a letter and a rank', () => {
    const g = gradeRun(run());
    expect(g.score).toBeGreaterThanOrEqual(0);
    expect(g.score).toBeLessThanOrEqual(100);
    expect(g.letter).toMatch(LETTER);
    expect(g.rank.length).toBeGreaterThan(0);
  });

  it('letters rise with score', () => {
    const lo = gradeRun(run({ quality: 2, diversity: 2 }, 20));
    const hi = gradeRun(run({ quality: 9, diversity: 9 }, 90));
    expect(hi.score).toBeGreaterThan(lo.score);
    expect(ORDER.indexOf(hi.letter)).toBeGreaterThan(ORDER.indexOf(lo.letter));
  });

  it('better quality raises the score', () => {
    const a = gradeRun(run({ quality: 4 })).score;
    const b = gradeRun(run({ quality: 8 })).score;
    expect(b).toBeGreaterThan(a);
  });

  it('higher public trust raises the score', () => {
    expect(gradeRun(run({}, 90)).score).toBeGreaterThan(gradeRun(run({}, 40)).score);
  });

  it('better diversity raises the score', () => {
    expect(gradeRun(run({ diversity: 9 })).score).toBeGreaterThan(gradeRun(run({ diversity: 3 })).score);
  });

  it('a faster, cheaper scheme scores higher', () => {
    expect(gradeRun(run({ weeks: 4, cost: 3000 })).score).toBeGreaterThan(gradeRun(run({ weeks: 30, cost: 15000 })).score);
  });

  it('quality, diversity and trust count more than speed and cost', () => {
    const base = gradeRun(run()).score;
    const betterQuality = gradeRun(run({ quality: 10 })).score - base;
    const betterSpeed = gradeRun(run({ weeks: 4 })).score - gradeRun(run({ weeks: 30 })).score;
    expect(betterQuality).toBeGreaterThan(0);
    expect(betterSpeed).toBeGreaterThan(0);
    const w = schemeConfig.grade.weights;
    expect(w.quality).toBeGreaterThan(w.speed);
    expect(w.diversity).toBeGreaterThan(w.cost);
    expect(w.trust).toBeGreaterThan(w.speed);
  });

  it('a lost game never grades above D', () => {
    const perfect = run({ quality: 10, diversity: 10, weeks: 2, cost: 1000 }, 100, 'lost');
    const g = gradeRun(perfect);
    expect(ORDER.indexOf(g.letter)).toBeLessThanOrEqual(ORDER.indexOf('D'));
  });

  it('copes with a game lost after only a few years', () => {
    const short = { history: [rec(1), rec(2)], trustHistory: [40, 0], ended: 'lost' as const };
    const g = gradeRun(short);
    expect(g.letter).toMatch(LETTER);
    expect(Number.isFinite(g.score)).toBe(true);
  });
});
