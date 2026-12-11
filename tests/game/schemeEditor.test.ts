import { describe, expect, it } from 'vitest';
import {
  addReviewer,
  applyEdit,
  blockWarnings,
  connect,
  connectTargets,
  disconnect,
  maxColumn,
  moveReviewer,
  removeReviewer,
  setAcceptCut,
  setGrantSlots,
  setLineK,
  setLineKind,
  setLineOrder,
  setRejectCut,
  setResubmitTake,
  setReviewerType,
  stepLineK,
  type EditResult,
} from '../../src/game/schemeEditor';
import { schemeConfig } from '../../src/sim/config';
import { generateProposals } from '../../src/sim/proposals';
import { makeRng } from '../../src/sim/rng';
import { line, reviewer } from '../../src/sim/scheme';
import { runYear } from '../../src/sim/simulate';
import { FUNDED_ID, POOL_ID, type Line, type Port, type Scheme } from '../../src/sim/types';
import { validateScheme } from '../../src/sim/validate';

const E = schemeConfig.editor;
const EMPTY: Scheme = { reviewers: [], lines: [], grantSlots: 8 };

/** Unwrap a successful edit, failing the test with the error otherwise. */
function ok(r: EditResult): Scheme {
  if (!r.ok) throw new Error(`expected success, got: ${r.error}`);
  return r.scheme;
}
function okId(r: EditResult): [Scheme, string] {
  if (!r.ok) throw new Error(`expected success, got: ${r.error}`);
  expect(r.id).toBeTypeOf('string');
  return [r.scheme, r.id!];
}
function fails(r: EditResult, pattern?: RegExp): string {
  expect(r.ok).toBe(false);
  const error = (r as { error: string }).error;
  expect(error.length).toBeGreaterThan(0);
  if (pattern) expect(error).toMatch(pattern);
  return error;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

const lineById = (s: Scheme, id: string) => s.lines.find((l) => l.id === id)!;
const node = (s: Scheme, id: string) => s.reviewers.find((r) => r.id === id)!;
const ordersOn = (s: Scheme, from: string, port: Port) =>
  s.lines
    .filter((l) => l.from === from && l.port === port)
    .sort((a, b) => a.order - b.order)
    .map((l) => [l.to, l.order]);

/** Pool → r1 (col 1) → r2 (col 2) → Funded, all Pass all, built only through the editor. */
function twoBlocks(): Scheme {
  let s = ok(addReviewer(EMPTY, 'generalScientists', 1));
  s = ok(addReviewer(s, 'relevantExperts', 2));
  s = ok(connect(s, { from: POOL_ID, port: 'out', to: 'r1' }));
  s = ok(connect(s, { from: 'r1', port: 'all', to: 'r2' }));
  s = ok(connect(s, { from: 'r2', port: 'all', to: FUNDED_ID }));
  return s;
}

/** Two reviewer columns: pool → General Scientists → Relevant Experts → Funded. */
const TWO_COLUMNS: Scheme = {
  reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
  lines: [
    line(POOL_ID, 'out', 'r1', 'random', 60),
    line('r1', 'all', 'r2', 'top', 25),
    line('r2', 'all', FUNDED_ID, 'top', 8),
  ],
  grantSlots: 8,
};

describe('maxColumn', () => {
  it('is 0 with no reviewers and the highest column otherwise', () => {
    expect(maxColumn(EMPTY)).toBe(0);
    expect(maxColumn(TWO_COLUMNS)).toBe(2);
  });
});

describe('addReviewer', () => {
  it('adds a block with default cut-offs and a fresh id', () => {
    const [s, id] = okId(addReviewer(EMPTY, 'relevantExperts', 1));
    expect(s.reviewers).toEqual([
      { id, type: 'relevantExperts', column: 1, acceptCut: schemeConfig.defaults.acceptCut, rejectCut: schemeConfig.defaults.rejectCut },
    ]);
  });

  it('keeps every block id unique, including after removals', () => {
    let s = EMPTY;
    for (let i = 0; i < 4; i++) s = ok(addReviewer(s, 'generalPopulation', 1));
    s = ok(removeReviewer(s, 'r2'));
    s = ok(addReviewer(s, 'generalPopulation', 1));
    s = ok(removeReviewer(s, 'r5'));
    s = ok(addReviewer(s, 'generalPopulation', 1));
    const ids = s.reviewers.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Ids come from what is on the board, so a removed block's id can come back;
    // the UI must clear any selection pointing at a removed block.
  });

  it('keeps every line id unique, including after disconnects', () => {
    let s = twoBlocks();
    s = ok(disconnect(s, s.lines[1].id));
    s = ok(connect(s, { from: 'r1', port: 'accepted', to: 'r2' }));
    s = ok(connect(s, { from: 'r1', port: 'needsReview', to: 'r2' }));
    const ids = s.lines.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lets several blocks share a column', () => {
    let s = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    s = ok(addReviewer(s, 'generalScientists', 1));
    expect(s.reviewers.map((r) => r.column)).toEqual([1, 1]);
  });

  it('puts a block past the last column into the next new column', () => {
    const s = ok(addReviewer(TWO_COLUMNS, 'generalPopulation', 9));
    expect(s.reviewers.at(-1)!.column).toBe(3);
  });

  it('rejects column 0 or below (the Application pool column)', () => {
    fails(addReviewer(EMPTY, 'generalPopulation', 0));
    fails(addReviewer(EMPTY, 'generalPopulation', -2));
  });

  it('inserting a column shifts that column and later ones right, keeping lines valid', () => {
    const base = twoBlocks();
    const [s, id] = okId(addReviewer(base, 'generalPopulation', 2, true));
    expect(node(s, id).column).toBe(2);
    expect(node(s, 'r1').column).toBe(1);
    expect(node(s, 'r2').column).toBe(3);
    expect(validateScheme(s).errors).not.toContainEqual(expect.stringMatching(/right/));
  });

  it('does not mutate the input', () => {
    const base = deepFreeze(twoBlocks());
    expect(() => addReviewer(base, 'generalPopulation', 1)).not.toThrow();
  });
});

describe('removeReviewer', () => {
  it('removes the block and every line to or from it', () => {
    const s = ok(removeReviewer(twoBlocks(), 'r1'));
    expect(s.reviewers.map((r) => r.id)).toEqual(['r2']);
    expect(s.lines.some((l) => l.from === 'r1' || l.to === 'r1')).toBe(false);
    expect(s.lines).toHaveLength(1);
  });

  it('renumbers the fan-out order on ports that lost a line', () => {
    let s = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    s = ok(addReviewer(s, 'generalScientists', 1));
    s = ok(addReviewer(s, 'relevantExperts', 1));
    for (const to of ['r1', 'r2', 'r3']) s = ok(connect(s, { from: POOL_ID, port: 'out', to, kind: 'random', k: 20 }));
    s = ok(removeReviewer(s, 'r2'));
    expect(ordersOn(s, POOL_ID, 'out')).toEqual([['r1', 1], ['r3', 2]]);
  });

  it('closes the gap when a column becomes empty', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    s = ok(removeReviewer(s, 'r2'));
    expect(s.reviewers.map((r) => [r.id, r.column])).toEqual([['r1', 1], ['r3', 2]]);
  });

  it('refuses to remove the Application pool or Funded', () => {
    fails(removeReviewer(twoBlocks(), POOL_ID));
    fails(removeReviewer(twoBlocks(), FUNDED_ID));
  });

  it('reports an unknown id', () => {
    fails(removeReviewer(twoBlocks(), 'nope'));
  });

  it('does not mutate the input', () => {
    const base = deepFreeze(twoBlocks());
    expect(() => removeReviewer(base, 'r1')).not.toThrow();
  });
});

describe('setReviewerType', () => {
  it('changes the type but keeps lines, column and cut-offs', () => {
    let s = ok(setAcceptCut(twoBlocks(), 'r1', 0.7));
    const before = s;
    s = ok(setReviewerType(s, 'r1', 'underrepGeneralScientists'));
    expect(node(s, 'r1')).toEqual({ ...node(before, 'r1'), type: 'underrepGeneralScientists' });
    expect(s.lines).toEqual(before.lines);
  });

  it('reports an unknown id', () => {
    fails(setReviewerType(EMPTY, 'r9', 'generalPopulation'));
  });
});

describe('moveReviewer', () => {
  it('moves a block when its lines still point rightward', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3)); // r3 in col 3, no lines
    s = ok(moveReviewer(s, 'r3', 1));
    expect(node(s, 'r3').column).toBe(1);
  });

  it('refuses a move that would make an incoming line point left or stay in the same column', () => {
    const s = twoBlocks();
    fails(moveReviewer(s, 'r2', 1), /right/i);
  });

  it('refuses a move that would make an outgoing line point left', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    fails(moveReviewer(s, 'r1', 2), /right/i);
  });

  it('ignores Resubmit lines, which always go back to the pool', () => {
    let s = twoBlocks();
    s = ok(connect(s, { from: 'r2', port: 'needsReview', to: POOL_ID }));
    s = ok(addReviewer(s, 'generalPopulation', 2)); // keeps column 2 occupied
    s = ok(moveReviewer(s, 'r2', 3));
    expect(node(s, 'r2').column).toBe(3);
  });

  it('closes any column the move leaves empty', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    s = ok(moveReviewer(s, 'r3', 2));
    expect(maxColumn(s)).toBe(2);
  });

  it('rejects column 0 and unknown ids', () => {
    fails(moveReviewer(twoBlocks(), 'r1', 0));
    fails(moveReviewer(twoBlocks(), 'nope', 1));
  });
});

describe('cut-offs', () => {
  it('clamps to 0–1 and rounds to two decimals', () => {
    let s = ok(setAcceptCut(twoBlocks(), 'r1', 1.7));
    expect(node(s, 'r1').acceptCut).toBe(1);
    s = ok(setRejectCut(s, 'r1', -0.3));
    expect(node(s, 'r1').rejectCut).toBe(0);
    s = ok(setAcceptCut(s, 'r1', 0.6666));
    expect(node(s, 'r1').acceptCut).toBe(0.67);
  });

  it('lowering Accept below Reject pulls Reject down with it', () => {
    const s = ok(setAcceptCut(twoBlocks(), 'r1', 0.3));
    expect(node(s, 'r1')).toMatchObject({ acceptCut: 0.3, rejectCut: 0.3 });
  });

  it('raising Reject above Accept pushes Accept up with it', () => {
    const s = ok(setRejectCut(twoBlocks(), 'r1', 0.8));
    expect(node(s, 'r1')).toMatchObject({ acceptCut: 0.8, rejectCut: 0.8 });
  });

  it('always keeps 0 ≤ reject ≤ accept ≤ 1', () => {
    let s = twoBlocks();
    for (const v of [0.9, -1, 0.2, 2, 0.5, 0.49, 0.51, 0]) {
      s = ok(setAcceptCut(s, 'r1', v));
      s = ok(setRejectCut(s, 'r1', 1 - v));
      const { acceptCut, rejectCut } = node(s, 'r1');
      expect(0 <= rejectCut && rejectCut <= acceptCut && acceptCut <= 1).toBe(true);
    }
  });

  it('only changes the block it was asked to', () => {
    const s = ok(setAcceptCut(twoBlocks(), 'r1', 0.9));
    expect(node(s, 'r2').acceptCut).toBe(schemeConfig.defaults.acceptCut);
  });

  it('reports an unknown id', () => {
    fails(setAcceptCut(EMPTY, 'r1', 0.5));
    fails(setRejectCut(EMPTY, 'r1', 0.5));
  });
});

describe('connect', () => {
  it('defaults to Pass all and returns the new line id', () => {
    const base = ok(addReviewer(EMPTY, 'generalScientists', 1));
    const [s, id] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1' }));
    expect(lineById(s, id)).toMatchObject({ from: POOL_ID, port: 'out', to: 'r1', kind: 'passAll', order: 1 });
  });

  it('defaults a line back to the pool to Resubmit next year, passing all', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'rejected', to: POOL_ID }));
    expect(lineById(s, id)).toMatchObject({ kind: 'resubmit', take: 'all' });
  });

  it('gives k-based lines the default k and clamps a requested k', () => {
    const base = ok(addReviewer(EMPTY, 'generalScientists', 1));
    const [a, id1] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'random' }));
    expect(lineById(a, id1).k).toBe(E.defaultK);
    const [b, id2] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'random', k: 10_000 }));
    expect(lineById(b, id2).k).toBe(E.kMax);
    const [c, id3] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'random', k: 0 }));
    expect(lineById(c, id3).k).toBe(E.kMin);
  });

  it('numbers fan-out separately for each port', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    s = ok(connect(s, { from: 'r1', port: 'all', to: 'r3', kind: 'top', k: 5 }));
    s = ok(connect(s, { from: 'r1', port: 'accepted', to: 'r3' }));
    s = ok(connect(s, { from: 'r1', port: 'accepted', to: FUNDED_ID }));
    expect(ordersOn(s, 'r1', 'all')).toEqual([['r2', 1], ['r3', 2]]);
    expect(ordersOn(s, 'r1', 'accepted')).toEqual([['r3', 1], [FUNDED_ID, 2]]);
  });

  it('allows Random k straight from the pool to Funded', () => {
    const s = ok(connect(EMPTY, { from: POOL_ID, port: 'out', to: FUNDED_ID, kind: 'random', k: 8 }));
    expect(validateScheme(s).ok).toBe(true);
  });

  const s = twoBlocks();
  const bad: [string, Parameters<typeof connect>[1]][] = [
    ['from Funded', { from: FUNDED_ID, port: 'all', to: 'r1' }],
    ['into the pool without Resubmit', { from: 'r2', port: 'rejected', to: POOL_ID, kind: 'passAll' }],
    ['Resubmit from Accepted', { from: 'r2', port: 'accepted', to: POOL_ID, kind: 'resubmit' }],
    ['Resubmit from All', { from: 'r2', port: 'all', to: POOL_ID, kind: 'resubmit' }],
    ['Resubmit to a reviewer', { from: 'r2', port: 'rejected', to: 'r1', kind: 'resubmit' }],
    ['second chance from Needs Review', { from: 'r1', port: 'needsReview', to: 'r2', kind: 'secondChance' }],
    ['second chance to Funded', { from: 'r1', port: 'rejected', to: FUNDED_ID, kind: 'secondChance' }],
    ['Top k from the unscored pool', { from: POOL_ID, port: 'out', to: 'r2', kind: 'top' }],
    ['Lottery from the unscored pool', { from: POOL_ID, port: 'out', to: 'r2', kind: 'lottery' }],
    ['a block to itself', { from: 'r1', port: 'all', to: 'r1' }],
    ['leftward', { from: 'r2', port: 'all', to: 'r1' }],
    ['an unknown source', { from: 'ghost', port: 'all', to: 'r1' }],
    ['an unknown target', { from: 'r1', port: 'all', to: 'ghost' }],
    ['a reviewer port on the pool', { from: POOL_ID, port: 'all', to: 'r1' }],
    ['the pool port on a reviewer', { from: 'r1', port: 'out', to: 'r2' }],
    ['a duplicate of an existing line', { from: 'r1', port: 'all', to: 'r2' }],
  ];
  for (const [what, req] of bad) {
    it(`rejects a line ${what}`, () => {
      fails(connect(s, req));
    });
  }

  it('rejects a line between two blocks in the same column', () => {
    let t = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    t = ok(addReviewer(t, 'generalScientists', 1));
    fails(connect(t, { from: 'r1', port: 'all', to: 'r2' }), /right/i);
  });

  it('does not mutate the input', () => {
    const base = deepFreeze(twoBlocks());
    expect(() => connect(base, { from: 'r1', port: 'accepted', to: FUNDED_ID })).not.toThrow();
  });
});

describe('disconnect', () => {
  it('removes the line and renumbers the rest on that port', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    const [t, mid] = okId(connect(s, { from: 'r1', port: 'all', to: 'r3' }));
    s = ok(connect(t, { from: 'r1', port: 'all', to: FUNDED_ID }));
    s = ok(disconnect(s, mid));
    expect(ordersOn(s, 'r1', 'all')).toEqual([['r2', 1], [FUNDED_ID, 2]]);
  });

  it('reports an unknown line', () => {
    fails(disconnect(twoBlocks(), 'nope'));
  });
});

describe('setLineKind', () => {
  const firstLine = (s: Scheme, from: string, port: Port): Line => s.lines.find((l) => l.from === from && l.port === port)!;

  it('switches between Top, Random, Lottery and Pass all, keeping k', () => {
    let s = twoBlocks();
    const id = firstLine(s, 'r1', 'all').id;
    s = ok(setLineKind(s, id, 'top'));
    s = ok(setLineK(s, id, 25));
    for (const kind of ['random', 'lottery', 'passAll', 'top'] as const) {
      s = ok(setLineKind(s, id, kind));
      expect(lineById(s, id)).toMatchObject({ kind, k: 25 });
    }
  });

  it('refuses kinds the line is not allowed to be', () => {
    const s = twoBlocks();
    fails(setLineKind(s, firstLine(s, POOL_ID, 'out').id, 'top'));
    fails(setLineKind(s, firstLine(s, 'r1', 'all').id, 'resubmit'));
    fails(setLineKind(s, firstLine(s, 'r1', 'all').id, 'secondChance'));
  });

  it('keeps a line back to the pool as Resubmit', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'rejected', to: POOL_ID }));
    fails(setLineKind(s, id, 'passAll'));
  });

  it('allows a second chance from Rejected to a later reviewer', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r1', port: 'rejected', to: 'r2' }));
    expect(lineById(ok(setLineKind(s, id, 'secondChance')), id).kind).toBe('secondChance');
  });

  it('reports an unknown line', () => {
    fails(setLineKind(twoBlocks(), 'nope', 'top'));
  });
});

describe('k controls', () => {
  function topLine(): [Scheme, string] {
    const s = twoBlocks();
    const id = s.lines.find((l) => l.from === 'r1')!.id;
    return [ok(setLineKind(s, id, 'top')), id];
  }

  it('sets k and clamps it to the allowed range', () => {
    const [s, id] = topLine();
    expect(lineById(ok(setLineK(s, id, 30)), id).k).toBe(30);
    expect(lineById(ok(setLineK(s, id, 999)), id).k).toBe(E.kMax);
    expect(lineById(ok(setLineK(s, id, -4)), id).k).toBe(E.kMin);
    expect(lineById(ok(setLineK(s, id, 12.6)), id).k).toBe(13);
  });

  it('−/+ steps by kStep and stops at the limits', () => {
    let [s, id] = topLine();
    s = ok(setLineK(s, id, 10));
    s = ok(stepLineK(s, id, 1));
    expect(lineById(s, id).k).toBe(10 + E.kStep);
    s = ok(stepLineK(s, id, -1000));
    expect(lineById(s, id).k).toBe(E.kMin);
    s = ok(stepLineK(s, id, 1000));
    expect(lineById(s, id).k).toBe(E.kMax);
  });

  it('refuses k on Pass all and on a Resubmit line that passes all', () => {
    const s = twoBlocks();
    fails(setLineK(s, s.lines[0].id, 5), /pass all/i);
    const [t, id] = okId(connect(s, { from: 'r2', port: 'rejected', to: POOL_ID }));
    fails(setLineK(t, id, 5));
    const u = ok(setResubmitTake(t, id, 'random'));
    expect(lineById(ok(setLineK(u, id, 5)), id).k).toBe(5);
  });

  it('reports an unknown line', () => {
    fails(setLineK(twoBlocks(), 'nope', 3));
    fails(stepLineK(twoBlocks(), 'nope', 1));
  });
});

describe('setResubmitTake', () => {
  it('switches a Resubmit line between pass all and Random k', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'needsReview', to: POOL_ID }));
    const t = ok(setResubmitTake(s, id, 'random'));
    expect(lineById(t, id)).toMatchObject({ take: 'random', k: E.defaultK });
    expect(lineById(ok(setResubmitTake(t, id, 'all')), id).take).toBe('all');
  });

  it('only applies to Resubmit lines', () => {
    const s = twoBlocks();
    fails(setResubmitTake(s, s.lines[0].id, 'random'));
  });
});

describe('setLineOrder', () => {
  function threeFromPool(): Scheme {
    let s = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    s = ok(addReviewer(s, 'generalScientists', 1));
    s = ok(addReviewer(s, 'relevantExperts', 1));
    for (const to of ['r1', 'r2', 'r3']) s = ok(connect(s, { from: POOL_ID, port: 'out', to, kind: 'random', k: 10 }));
    return s;
  }
  const idTo = (s: Scheme, to: string) => s.lines.find((l) => l.to === to)!.id;

  it('moves a line to a new claim position and renumbers the others', () => {
    let s = threeFromPool();
    s = ok(setLineOrder(s, idTo(s, 'r3'), 1));
    expect(ordersOn(s, POOL_ID, 'out')).toEqual([['r3', 1], ['r1', 2], ['r2', 3]]);
    s = ok(setLineOrder(s, idTo(s, 'r3'), 3));
    expect(ordersOn(s, POOL_ID, 'out')).toEqual([['r1', 1], ['r2', 2], ['r3', 3]]);
  });

  it('clamps an out-of-range position', () => {
    let s = threeFromPool();
    s = ok(setLineOrder(s, idTo(s, 'r1'), 99));
    expect(ordersOn(s, POOL_ID, 'out').at(-1)).toEqual(['r1', 3]);
    s = ok(setLineOrder(s, idTo(s, 'r1'), -5));
    expect(ordersOn(s, POOL_ID, 'out')[0]).toEqual(['r1', 1]);
  });

  it('leaves other ports alone', () => {
    let s = threeFromPool();
    s = ok(connect(s, { from: 'r1', port: 'all', to: FUNDED_ID }));
    const before = ordersOn(s, 'r1', 'all');
    s = ok(setLineOrder(s, idTo(s, 'r2'), 1));
    expect(ordersOn(s, 'r1', 'all')).toEqual(before);
  });

  it('reports an unknown line', () => {
    fails(setLineOrder(threeFromPool(), 'nope', 1));
  });
});

describe('setGrantSlots', () => {
  it('sets, rounds and clamps the number of grants', () => {
    expect(ok(setGrantSlots(EMPTY, 12)).grantSlots).toBe(12);
    expect(ok(setGrantSlots(EMPTY, 6.4)).grantSlots).toBe(6);
    expect(ok(setGrantSlots(EMPTY, 0)).grantSlots).toBe(E.minGrantSlots);
    expect(ok(setGrantSlots(EMPTY, 500)).grantSlots).toBe(E.maxGrantSlots);
  });
});

describe('connectTargets', () => {
  it('from the pool: every reviewer and Funded', () => {
    let s = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    s = ok(addReviewer(s, 'generalScientists', 2));
    expect(connectTargets(s, POOL_ID, 'out').sort()).toEqual([FUNDED_ID, 'r1', 'r2'].sort());
  });

  it('from a reviewer: only later columns and Funded, never itself or its own column', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 1)); // r3 shares r1's column
    expect(connectTargets(s, 'r1', 'accepted').sort()).toEqual([FUNDED_ID, 'r2'].sort());
  });

  it('includes the pool only from Needs Review or Rejected', () => {
    const s = twoBlocks();
    expect(connectTargets(s, 'r1', 'needsReview')).toContain(POOL_ID);
    expect(connectTargets(s, 'r1', 'rejected')).toContain(POOL_ID);
    expect(connectTargets(s, 'r1', 'accepted')).not.toContain(POOL_ID);
    expect(connectTargets(s, 'r1', 'all')).not.toContain(POOL_ID);
  });

  it('with a line type, only targets that type can reach', () => {
    const s = twoBlocks();
    expect(connectTargets(s, 'r1', 'rejected', 'resubmit')).toEqual([POOL_ID]);
    expect(connectTargets(s, 'r1', 'rejected', 'secondChance')).toEqual(['r2']);
    expect(connectTargets(s, 'r1', 'accepted', 'secondChance')).toEqual([]);
    expect(connectTargets(s, POOL_ID, 'out', 'top')).toEqual([]);
    expect(connectTargets(s, 'r1', 'accepted', 'top').sort()).toEqual([FUNDED_ID, 'r2'].sort());
  });

  it('leaves out targets this port is already connected to', () => {
    expect(connectTargets(twoBlocks(), 'r1', 'all')).not.toContain('r2');
  });

  it('is empty from Funded or an unknown block', () => {
    expect(connectTargets(twoBlocks(), FUNDED_ID, 'all')).toEqual([]);
    expect(connectTargets(twoBlocks(), 'ghost', 'all')).toEqual([]);
  });

  it('every listed target actually connects', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    for (const port of ['all', 'accepted', 'needsReview', 'rejected'] as const)
      for (const to of connectTargets(s, 'r1', port)) expect(connect(s, { from: 'r1', port, to }).ok).toBe(true);
  });
});

describe('blockWarnings', () => {
  it('no warnings when the All port carries the proposals onward', () => {
    expect(blockWarnings(twoBlocks())).toEqual({ r1: [], r2: [] });
  });

  it('warns about Accepted and Needs Review with nothing attached', () => {
    const s = ok(addReviewer(twoBlocks(), 'generalPopulation', 3));
    const w = blockWarnings(s).r3;
    expect(w).toHaveLength(2);
    expect(w.join(' ')).toMatch(/Accepted/);
    expect(w.join(' ')).toMatch(/Needs Review/);
  });

  it('counts a Resubmit line as attached', () => {
    let s = ok(disconnect(twoBlocks(), twoBlocks().lines.find((l) => l.from === 'r2')!.id));
    s = ok(connect(s, { from: 'r2', port: 'accepted', to: FUNDED_ID }));
    s = ok(connect(s, { from: 'r2', port: 'needsReview', to: POOL_ID }));
    expect(blockWarnings(s).r2).toEqual([]);
  });
});

describe('applyEdit', () => {
  it('routes each action to the matching edit', () => {
    let s = ok(applyEdit(EMPTY, { type: 'addReviewer', reviewerType: 'generalScientists', column: 1 }));
    s = ok(applyEdit(s, { type: 'connect', from: POOL_ID, port: 'out', to: 'r1' }));
    s = ok(applyEdit(s, { type: 'connect', from: 'r1', port: 'all', to: FUNDED_ID, kind: 'top', k: 8 }));
    s = ok(applyEdit(s, { type: 'setGrantSlots', n: 8 }));
    s = ok(applyEdit(s, { type: 'setAcceptCut', id: 'r1', value: 0.7 }));
    expect(validateScheme(s).ok).toBe(true);
    expect(node(s, 'r1').acceptCut).toBe(0.7);
  });

  it('passes errors through', () => {
    fails(applyEdit(EMPTY, { type: 'removeReviewer', id: 'r1' }));
  });
});

describe('end to end', () => {
  it('a scheme built only with the editor validates and runs', () => {
    let s = EMPTY;
    s = ok(addReviewer(s, 'generalPopulation', 1));
    s = ok(addReviewer(s, 'underrepRelevantExperts', 2));
    s = ok(connect(s, { from: POOL_ID, port: 'out', to: 'r1', kind: 'random', k: 150 }));
    s = ok(connect(s, { from: 'r1', port: 'all', to: 'r2', kind: 'top', k: 20 }));
    s = ok(connect(s, { from: 'r2', port: 'accepted', to: FUNDED_ID }));
    s = ok(connect(s, { from: 'r2', port: 'needsReview', to: POOL_ID }));
    s = ok(connect(s, { from: 'r1', port: 'rejected', to: 'r2', kind: 'secondChance', k: 5 }));
    expect(validateScheme(s)).toEqual({ ok: true, errors: [] });
    const rng = makeRng(1);
    const r = runYear(s, generateProposals(rng), rng);
    expect(r.funded.length).toBeGreaterThan(0);
    expect(r.funded.length).toBeLessThanOrEqual(s.grantSlots);
  });
});
