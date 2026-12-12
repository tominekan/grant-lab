export interface Pt {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Space a passing line keeps from a block; its label is centred on the line and fits in this. */
export const CLEARANCE = 18;
/** Space between two lines passing the same column, so their labels don't overlap. */
export const LANE = 26;
/** Lines stay below the column headings. */
export const MIN_Y = 24;
/** Extra distance a line will go to avoid a bend. */
const BEND_COST = 12;
/** Larger than any detour: lines share a lane, hiding a label, only when every lane is taken. */
const SHARED_COST = 100_000;

const curve = (a: Pt, b: Pt) => {
  const xm = (a.x + b.x) / 2;
  return ` C ${xm} ${a.y}, ${xm} ${b.y}, ${b.x} ${b.y}`;
};

/**
 * Draws a line from a port to a block. It crosses each column in between level, at a height that
 * clears every block there, and only bends in the empty space between columns.
 * `columns` are the blocks of those in-between columns, left to right. `taken` holds the heights
 * earlier lines use in the same columns; the chosen heights are added to it.
 */
export function routeLine(from: Pt, to: Pt, columns: Box[][], taken: number[][] = columns.map(() => [])): { d: string; mid: Pt } {
  const start = `M ${from.x} ${from.y}`;
  if (columns.length === 0) return { d: start + curve(from, to), mid: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } };

  const heights = [from.y, to.y];
  for (const b of columns.flat()) {
    for (let lane = 0; lane < 3; lane++) heights.push(b.top - CLEARANCE - lane * LANE, b.bottom + CLEARANCE + lane * LANE);
  }

  // The cheapest way to reach each usable height, one column at a time.
  const step = (a: number, b: number) => (a === b ? 0 : Math.abs(a - b) + BEND_COST);
  let routes = [{ ys: [] as number[], y: from.y, cost: 0 }];
  columns.forEach((boxes, i) => {
    const clear = (y: number) => y >= MIN_Y && boxes.every((b) => y <= b.top - CLEARANCE || y >= b.bottom + CLEARANCE);
    routes = heights.filter(clear).map((y) => {
      const shared = taken[i]!.some((t) => Math.abs(t - y) < LANE) ? SHARED_COST : 0;
      const best = routes.reduce((a, b) => (b.cost + step(b.y, y) < a.cost + step(a.y, y) ? b : a));
      return { ys: [...best.ys, y], y, cost: best.cost + step(best.y, y) + shared };
    });
    // Only before the board has been measured, when every box is empty.
    if (routes.length === 0) routes = [{ ys: columns.slice(0, i + 1).map(() => from.y), y: from.y, cost: 0 }];
  });
  const { ys } = routes.reduce((a, b) => (b.cost + step(b.y, to.y) < a.cost + step(a.y, to.y) ? b : a));

  let d = start;
  let at = from;
  const spans = columns.map((boxes) => ({ left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)) }));
  spans.forEach(({ left, right }, i) => {
    const y = ys[i]!;
    taken[i]!.push(y);
    d += curve(at, { x: left, y }) + ` L ${right} ${y}`;
    at = { x: right, y };
  });
  const m = Math.floor((columns.length - 1) / 2);
  return { d: d + curve(at, to), mid: { x: (spans[m]!.left + spans[m]!.right) / 2, y: ys[m]! } };
}
