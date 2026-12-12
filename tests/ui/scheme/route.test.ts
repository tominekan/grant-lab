import { describe, expect, it } from 'vitest';
import { CLEARANCE, LANE, MIN_Y, routeLine, type Box } from '../../../src/screens/scheme/route';

const box = (column: number, top: number, bottom: number): Box => ({ left: column * 300, right: column * 300 + 190, top, bottom });
const from = { x: 150, y: 150 };
const end = (columns: number) => ({ x: (columns + 1) * 300, y: 150 });

/** The height at which the path crosses each column (its level stretches). */
const levels = (d: string) => [...d.matchAll(/L \S+ (\S+)/g)].map((m) => Number(m[1]));
const clears = (y: number, boxes: Box[]) => boxes.every((b) => y <= b.top - CLEARANCE || y >= b.bottom + CLEARANCE);

describe('routeLine', () => {
  it('draws one curve when no column is in between', () => {
    const { d, mid } = routeLine(from, { x: 300, y: 250 }, []);
    expect(d).toBe('M 150 150 C 225 150, 225 250, 300 250');
    expect(mid).toEqual({ x: 225, y: 200 });
  });

  it('goes around a block in the way, on the nearer side', () => {
    const below = [box(1, 60, 170)];
    const above = [box(1, 130, 300)];
    expect(levels(routeLine(from, end(1), [below]).d)).toEqual([170 + CLEARANCE]);
    expect(levels(routeLine(from, end(1), [above]).d)).toEqual([130 - CLEARANCE]);
  });

  it('stays level when nothing is in the way', () => {
    expect(levels(routeLine(from, end(1), [[box(1, 200, 300)]]).d)).toEqual([150]);
  });

  it('passes between two blocks when there is room', () => {
    expect(levels(routeLine(from, end(1), [[box(1, 30, 130), box(1, 166, 280)]]).d)).toEqual([148]);
  });

  it('goes below a block that reaches up to the column heading', () => {
    const [y] = levels(routeLine(from, end(1), [[box(1, MIN_Y + 2, 400)]]).d);
    expect(y).toBe(400 + CLEARANCE);
  });

  it('clears the blocks of every column it passes', () => {
    const columns = [[box(1, 90, 200)], [box(2, 30, 130), box(2, 166, 280)], [box(3, 120, 240)]];
    const ys = levels(routeLine(from, end(3), columns).d);
    expect(ys).toHaveLength(3);
    ys.forEach((y, i) => expect(clears(y, columns[i]!)).toBe(true));
  });

  it('gives two lines passing the same column their own lanes', () => {
    const columns = [[box(1, 100, 200)]];
    const taken: number[][] = [[]];
    const [a] = levels(routeLine(from, end(1), columns, taken).d);
    const [b] = levels(routeLine(from, end(1), columns, taken).d);
    expect(Math.abs(a! - b!)).toBeGreaterThanOrEqual(LANE);
  });

  it('takes a long way round rather than share the lane between two blocks', () => {
    const columns = [[box(1, 30, 130), box(1, 166, 600)]];
    const taken = [[148]];
    expect(levels(routeLine(from, end(1), columns, taken).d)).toEqual([600 + CLEARANCE]);
  });

  it('puts the label on the line', () => {
    const { mid } = routeLine(from, end(1), [[box(1, 60, 170)]]);
    expect(mid).toEqual({ x: 395, y: 170 + CLEARANCE });
  });
});
