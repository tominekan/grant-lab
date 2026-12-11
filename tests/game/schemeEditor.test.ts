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
  setBar,
  setGrantSlots,
  setLineK,
  setLineKind,
  setTryAgainTake,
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
/** Pool → r1 (col 1) → r2 (col 2) → Funded, all Everyone, built only through the editor. */
function twoBlocks(): Scheme {
  let s = ok(addReviewer(EMPTY, 'generalScientists', 1));
  s = ok(addReviewer(s, 'relevantExperts', 2));
  s = ok(connect(s, { from: POOL_ID, port: 'out', to: 'r1' }));
  s = ok(connect(s, { from: 'r1', port: 'reviewed', to: 'r2' }));
  s = ok(connect(s, { from: 'r2', port: 'reviewed', to: FUNDED_ID }));
  return s;
}

/** Two reviewer columns: pool → General Scientists → Relevant Experts → Funded. */
const TWO_COLUMNS: Scheme = {
  reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 2)],
  lines: [
    line(POOL_ID, 'out', 'r1', 'lottery', 60),
    line('r1', 'reviewed', 'r2', 'best', 25),
    line('r2', 'reviewed', FUNDED_ID, 'best', 8),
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
  it('adds a block with the default quality bar and a fresh id', () => {
    const [s, id] = okId(addReviewer(EMPTY, 'relevantExperts', 1));
    expect(s.reviewers).toEqual([
      { id, type: 'relevantExperts', column: 1, bar: schemeConfig.defaults.bar },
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
    s = ok(connect(s, { from: 'r1', port: 'reviewed', to: 'r2' }));
    s = ok(connect(s, { from: 'r1', port: 'turnedDown', to: 'r2' }));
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
  it('changes the type but keeps lines, column and quality bar', () => {
    let s = ok(setBar(twoBlocks(), 'r1', 0.7));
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

  it('ignores Try-again lines, which always go back to the pool', () => {
    let s = twoBlocks();
    s = ok(connect(s, { from: 'r2', port: 'turnedDown', to: POOL_ID }));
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

describe('setBar', () => {
  it('clamps to 0–1 and rounds to two decimals, on that block only', () => {
    const bar = (v: number) => node(ok(setBar(twoBlocks(), 'r1', v)), 'r1').bar;
    expect([bar(1.7), bar(-0.3), bar(0.6666)]).toEqual([1, 0, 0.67]);
    expect(node(ok(setBar(twoBlocks(), 'r1', 0.9)), 'r2').bar).toBe(schemeConfig.defaults.bar);
  });

  it('reports an unknown id', () => {
    fails(setBar(EMPTY, 'r1', 0.5));
  });
});

describe('connect', () => {
  it('defaults to Everyone and returns the new line id', () => {
    const base = ok(addReviewer(EMPTY, 'generalScientists', 1));
    const [s, id] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1' }));
    expect(lineById(s, id)).toMatchObject({ from: POOL_ID, port: 'out', to: 'r1', kind: 'everyone' });
  });

  it('defaults a line back to the pool to Try again next year, for everyone', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'turnedDown', to: POOL_ID }));
    expect(lineById(s, id)).toMatchObject({ kind: 'tryAgain', take: 'all' });
  });

  it('gives k-based lines the default k and clamps a requested k', () => {
    const base = ok(addReviewer(EMPTY, 'generalScientists', 1));
    const [a, id1] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'lottery' }));
    expect(lineById(a, id1).k).toBe(E.defaultK);
    const [b, id2] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'lottery', k: 10_000 }));
    expect(lineById(b, id2).k).toBe(E.kMax);
    const [c, id3] = okId(connect(base, { from: POOL_ID, port: 'out', to: 'r1', kind: 'lottery', k: 0 }));
    expect(lineById(c, id3).k).toBe(E.kMin);
  });

  it('allows a Lottery straight from the pool to Funded', () => {
    const s = ok(connect(EMPTY, { from: POOL_ID, port: 'out', to: FUNDED_ID, kind: 'lottery', k: 8 }));
    expect(validateScheme(s).ok).toBe(true);
  });

  const s = twoBlocks();
  const bad: [string, Parameters<typeof connect>[1]][] = [
    ['from Funded', { from: FUNDED_ID, port: 'reviewed', to: 'r1' }],
    ['into the pool without Try again', { from: 'r2', port: 'turnedDown', to: POOL_ID, kind: 'everyone' }],
    ['Try again from Reviewed', { from: 'r2', port: 'reviewed', to: POOL_ID, kind: 'tryAgain' }],
    ['Try again to a reviewer', { from: 'r2', port: 'turnedDown', to: 'r1', kind: 'tryAgain' }],
    ['Best from the unscored pool', { from: POOL_ID, port: 'out', to: 'r2', kind: 'best' }],
    ['a block to itself', { from: 'r1', port: 'reviewed', to: 'r1' }],
    ['leftward', { from: 'r2', port: 'reviewed', to: 'r1' }],
    ['an unknown source', { from: 'ghost', port: 'reviewed', to: 'r1' }],
    ['an unknown target', { from: 'r1', port: 'reviewed', to: 'ghost' }],
    ['a reviewer port on the pool', { from: POOL_ID, port: 'reviewed', to: 'r1' }],
    ['the pool port on a reviewer', { from: 'r1', port: 'out', to: 'r2' }],
    ['a duplicate of an existing line', { from: 'r1', port: 'reviewed', to: 'r2' }],
  ];
  for (const [what, req] of bad) {
    it(`rejects a line ${what}`, () => {
      fails(connect(s, req));
    });
  }

  it('rejects a line between two blocks in the same column', () => {
    let t = ok(addReviewer(EMPTY, 'generalPopulation', 1));
    t = ok(addReviewer(t, 'generalScientists', 1));
    fails(connect(t, { from: 'r1', port: 'reviewed', to: 'r2' }), /right/i);
  });

  it('does not mutate the input', () => {
    const base = deepFreeze(twoBlocks());
    expect(() => connect(base, { from: 'r1', port: 'reviewed', to: FUNDED_ID })).not.toThrow();
  });
});

describe('disconnect', () => {
  it('removes only that line', () => {
    const s = twoBlocks();
    const t = ok(disconnect(s, s.lines[1]!.id));
    expect(t.lines).toEqual([s.lines[0], s.lines[2]]);
  });

  it('reports an unknown line', () => {
    fails(disconnect(twoBlocks(), 'nope'));
  });
});

describe('setLineKind', () => {
  const firstLine = (s: Scheme, from: string, port: Port): Line => s.lines.find((l) => l.from === from && l.port === port)!;

  it('switches between Best, Lottery and Everyone, keeping k', () => {
    let s = twoBlocks();
    const id = firstLine(s, 'r1', 'reviewed').id;
    s = ok(setLineKind(s, id, 'best'));
    s = ok(setLineK(s, id, 25));
    for (const kind of ['lottery', 'everyone', 'best'] as const) {
      s = ok(setLineKind(s, id, kind));
      expect(lineById(s, id)).toMatchObject({ kind, k: 25 });
    }
  });

  it('refuses kinds the line is not allowed to be', () => {
    const s = twoBlocks();
    fails(setLineKind(s, firstLine(s, POOL_ID, 'out').id, 'best'));
    fails(setLineKind(s, firstLine(s, 'r1', 'reviewed').id, 'tryAgain'));
  });

  it('keeps a line back to the pool as Try again', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'turnedDown', to: POOL_ID }));
    fails(setLineKind(s, id, 'everyone'));
  });

  it('reports an unknown line', () => {
    fails(setLineKind(twoBlocks(), 'nope', 'best'));
  });
});

describe('k controls', () => {
  function topLine(): [Scheme, string] {
    const s = twoBlocks();
    const id = s.lines.find((l) => l.from === 'r1')!.id;
    return [ok(setLineKind(s, id, 'best')), id];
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

  it('refuses k on an Everyone line and on a Try-again line that sends everyone', () => {
    const s = twoBlocks();
    fails(setLineK(s, s.lines[0].id, 5), /everyone/i);
    const [t, id] = okId(connect(s, { from: 'r2', port: 'turnedDown', to: POOL_ID }));
    fails(setLineK(t, id, 5));
    const u = ok(setTryAgainTake(t, id, 'random'));
    expect(lineById(ok(setLineK(u, id, 5)), id).k).toBe(5);
  });

  it('reports an unknown line', () => {
    fails(setLineK(twoBlocks(), 'nope', 3));
    fails(stepLineK(twoBlocks(), 'nope', 1));
  });
});

describe('setTryAgainTake', () => {
  it('switches a Try-again line between everyone and a random number', () => {
    const [s, id] = okId(connect(twoBlocks(), { from: 'r2', port: 'turnedDown', to: POOL_ID }));
    const t = ok(setTryAgainTake(s, id, 'random'));
    expect(lineById(t, id)).toMatchObject({ take: 'random', k: E.defaultK });
    expect(lineById(ok(setTryAgainTake(t, id, 'all')), id).take).toBe('all');
  });

  it('only applies to Try-again lines', () => {
    const s = twoBlocks();
    fails(setTryAgainTake(s, s.lines[0].id, 'random'));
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

  it('from a reviewer: only later columns, Funded and (from Turned down) the pool, never itself or its own column', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 1)); // r3 shares r1's column
    expect(connectTargets(s, 'r1', 'turnedDown').sort()).toEqual([FUNDED_ID, POOL_ID, 'r2'].sort());
  });

  it('includes the pool only from Turned down', () => {
    const s = twoBlocks();
    expect(connectTargets(s, 'r1', 'turnedDown')).toContain(POOL_ID);
    expect(connectTargets(s, 'r1', 'reviewed')).not.toContain(POOL_ID);
  });

  it('with a line type, only targets that type can reach', () => {
    const s = twoBlocks();
    expect(connectTargets(s, 'r1', 'turnedDown', 'tryAgain')).toEqual([POOL_ID]);
    expect(connectTargets(s, 'r1', 'reviewed', 'tryAgain')).toEqual([]);
    expect(connectTargets(s, POOL_ID, 'out', 'best')).toEqual([]);
    expect(connectTargets(s, 'r1', 'turnedDown', 'best').sort()).toEqual([FUNDED_ID, 'r2'].sort());
  });

  it('leaves out targets this port is already connected to', () => {
    expect(connectTargets(twoBlocks(), 'r1', 'reviewed')).not.toContain('r2');
  });

  it('is empty from Funded or an unknown block', () => {
    expect(connectTargets(twoBlocks(), FUNDED_ID, 'reviewed')).toEqual([]);
    expect(connectTargets(twoBlocks(), 'ghost', 'reviewed')).toEqual([]);
  });

  it('every listed target actually connects', () => {
    let s = twoBlocks();
    s = ok(addReviewer(s, 'generalPopulation', 3));
    for (const port of ['reviewed', 'turnedDown'] as const)
      for (const to of connectTargets(s, 'r1', port)) expect(connect(s, { from: 'r1', port, to }).ok).toBe(true);
  });
});

describe('blockWarnings', () => {
  it('warns only about blocks whose Reviewed output has no line', () => {
    expect(blockWarnings(twoBlocks())).toEqual({ r1: [], r2: [] });
    const s = ok(connect(ok(addReviewer(twoBlocks(), 'generalPopulation', 1)), { from: 'r3', port: 'turnedDown', to: 'r2' }));
    expect(blockWarnings(s)).toEqual({ r1: [], r2: [], r3: [expect.stringMatching(/Reviewed has no line/)] });
  });
});

describe('applyEdit', () => {
  it('routes each action to the matching edit', () => {
    let s = ok(applyEdit(EMPTY, { type: 'addReviewer', reviewerType: 'generalScientists', column: 1 }));
    s = ok(applyEdit(s, { type: 'connect', from: POOL_ID, port: 'out', to: 'r1' }));
    s = ok(applyEdit(s, { type: 'connect', from: 'r1', port: 'reviewed', to: FUNDED_ID, kind: 'best', k: 8 }));
    s = ok(applyEdit(s, { type: 'setGrantSlots', n: 8 }));
    s = ok(applyEdit(s, { type: 'setBar', id: 'r1', value: 0.7 }));
    expect(validateScheme(s).ok).toBe(true);
    expect(node(s, 'r1').bar).toBe(0.7);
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
    s = ok(connect(s, { from: POOL_ID, port: 'out', to: 'r1', kind: 'lottery', k: 150 }));
    s = ok(connect(s, { from: 'r1', port: 'reviewed', to: 'r2', kind: 'best', k: 20 }));
    s = ok(connect(s, { from: 'r2', port: 'reviewed', to: FUNDED_ID }));
    s = ok(connect(s, { from: 'r2', port: 'turnedDown', to: POOL_ID }));
    s = ok(connect(s, { from: 'r1', port: 'turnedDown', to: 'r2', kind: 'lottery', k: 5 }));
    expect(validateScheme(s)).toEqual({ ok: true, errors: [] });
    const rng = makeRng(1);
    const r = runYear(s, generateProposals(rng), rng);
    expect(r.funded.length).toBeGreaterThan(0);
    expect(r.funded.length).toBeLessThanOrEqual(s.grantSlots);
  });
});
