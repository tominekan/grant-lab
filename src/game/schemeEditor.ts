import { schemeConfig, type ReviewerType } from '../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type Port, type ReviewerNode, type Scheme } from '../sim/types';
import { blockLabel, columnOf, lineErrors } from '../sim/validate';

/**
 * Pure editing operations for the Edit Scheme screen. Every function takes a Scheme and
 * returns a new one (the input is never mutated), or an error message the UI can show.
 */
export type EditResult = { ok: true; scheme: Scheme; id?: string } | { ok: false; error: string };

export interface ConnectRequest {
  from: string;
  port: Port;
  to: string;
  /** Defaults: 'resubmit' when `to` is the pool, otherwise 'passAll'. */
  kind?: LineKind;
  k?: number;
}

const E = schemeConfig.editor;
const done = (scheme: Scheme, id?: string): EditResult => ({ ok: true, scheme, id });
const fail = (error: string): EditResult => ({ ok: false, error });
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const clampK = (k: number) => clamp(Math.round(k), E.kMin, E.kMax);
const round2 = (x: number) => Math.round(x * 100) / 100;

const findReviewer = (s: Scheme, id: string) => s.reviewers.find((r) => r.id === id);
const findLine = (s: Scheme, id: string) => s.lines.find((l) => l.id === id);
const samePort = (a: Line, b: Pick<Line, 'from' | 'port'>) => a.from === b.from && a.port === b.port;

/** A fresh id: one more than the largest numeric suffix already used with this prefix. */
function nextId(prefix: string, ids: string[]): string {
  const used = ids.map((id) => (id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN)).filter(Number.isFinite);
  return `${prefix}${Math.max(0, ...used) + 1}`;
}

/** Renumber every port's lines 1..n, keeping their relative order. */
function renumber(lines: Line[]): Line[] {
  const groups = new Map<string, Line[]>();
  for (const l of lines) {
    const key = `${l.from}\u0000${l.port}`;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  const order = new Map<string, number>();
  for (const group of groups.values())
    group.sort((a, b) => a.order - b.order).forEach((l, i) => order.set(l.id, i + 1));
  return lines.map((l) => (l.order === order.get(l.id) ? l : { ...l, order: order.get(l.id)! }));
}

/** Close gaps so reviewer columns are exactly 1..n. */
function compactColumns(reviewers: ReviewerNode[]): ReviewerNode[] {
  const cols = [...new Set(reviewers.map((r) => r.column))].sort((a, b) => a - b);
  const map = new Map(cols.map((c, i) => [c, i + 1]));
  return reviewers.map((r) => (r.column === map.get(r.column) ? r : { ...r, column: map.get(r.column)! }));
}

function updateReviewer(s: Scheme, id: string, patch: (r: ReviewerNode) => ReviewerNode): EditResult {
  if (!findReviewer(s, id)) return fail(`No block called "${id}".`);
  return done({ ...s, reviewers: s.reviewers.map((r) => (r.id === id ? patch(r) : r)) });
}

/** Replace one line, refusing the change if the new line breaks a rule. */
function updateLine(s: Scheme, lineId: string, patch: (l: Line) => Line | string): EditResult {
  const old = findLine(s, lineId);
  if (!old) return fail(`No line called "${lineId}".`);
  const next = patch(old);
  if (typeof next === 'string') return fail(next);
  const errors = lineErrors(s, next);
  if (errors.length) return fail(errors[0]);
  return done({ ...s, lines: s.lines.map((l) => (l.id === lineId ? next : l)) });
}

const hasK = (l: Line) => l.kind !== 'passAll' && !(l.kind === 'resubmit' && l.take !== 'random');

export function maxColumn(s: Scheme): number {
  return Math.max(0, ...s.reviewers.map((r) => r.column));
}

export function addReviewer(s: Scheme, type: ReviewerType, column: number, insertColumn = false): EditResult {
  if (!(column >= 1)) return fail('Blocks go in a reviewer column (column 1 or later).');
  const col = Math.min(Math.round(column), maxColumn(s) + 1);
  const id = nextId('r', s.reviewers.map((r) => r.id));
  const shifted = insertColumn
    ? s.reviewers.map((r) => (r.column >= col ? { ...r, column: r.column + 1 } : r))
    : s.reviewers;
  const node: ReviewerNode = {
    id,
    type,
    column: col,
    acceptCut: schemeConfig.defaults.acceptCut,
    rejectCut: schemeConfig.defaults.rejectCut,
  };
  return done({ ...s, reviewers: [...shifted, node] }, id);
}

export function removeReviewer(s: Scheme, id: string): EditResult {
  if (id === POOL_ID || id === FUNDED_ID) return fail(`${blockLabel(s, id)} is always on the board and can't be removed.`);
  if (!findReviewer(s, id)) return fail(`No block called "${id}".`);
  return done({
    ...s,
    reviewers: compactColumns(s.reviewers.filter((r) => r.id !== id)),
    lines: renumber(s.lines.filter((l) => l.from !== id && l.to !== id)),
  });
}

export function setReviewerType(s: Scheme, id: string, type: ReviewerType): EditResult {
  return updateReviewer(s, id, (r) => ({ ...r, type }));
}

export function moveReviewer(s: Scheme, id: string, column: number): EditResult {
  if (!findReviewer(s, id)) return fail(`No block called "${id}".`);
  if (!(column >= 1)) return fail('Blocks go in a reviewer column (column 1 or later).');
  const col = Math.min(Math.round(column), maxColumn(s) + 1);
  const moved: Scheme = { ...s, reviewers: s.reviewers.map((r) => (r.id === id ? { ...r, column: col } : r)) };
  for (const l of moved.lines) {
    if (l.kind === 'resubmit' || (l.from !== id && l.to !== id)) continue;
    if (columnOf(moved, l.to)! <= columnOf(moved, l.from)!)
      return fail(
        `Can't move ${blockLabel(s, id)} there: its line ${blockLabel(s, l.from)} → ${blockLabel(s, l.to)} must point to a column further right.`,
      );
  }
  return done({ ...moved, reviewers: compactColumns(moved.reviewers) });
}

export function setAcceptCut(s: Scheme, id: string, value: number): EditResult {
  const v = round2(clamp(value, 0, 1));
  return updateReviewer(s, id, (r) => ({ ...r, acceptCut: v, rejectCut: Math.min(r.rejectCut, v) }));
}

export function setRejectCut(s: Scheme, id: string, value: number): EditResult {
  const v = round2(clamp(value, 0, 1));
  return updateReviewer(s, id, (r) => ({ ...r, rejectCut: v, acceptCut: Math.max(r.acceptCut, v) }));
}

export function connect(s: Scheme, req: ConnectRequest): EditResult {
  if (s.lines.some((l) => samePort(l, req) && l.to === req.to))
    return fail(`${blockLabel(s, req.from)} already sends this port's proposals to ${blockLabel(s, req.to)}.`);
  const kind = req.kind ?? (req.to === POOL_ID ? 'resubmit' : 'passAll');
  const line: Line = {
    id: nextId('l', s.lines.map((l) => l.id)),
    from: req.from,
    port: req.port,
    to: req.to,
    kind,
    k: clampK(req.k ?? E.defaultK),
    order: s.lines.filter((l) => samePort(l, req)).length + 1,
    ...(kind === 'resubmit' ? { take: 'all' as const } : {}),
  };
  const errors = lineErrors(s, line);
  if (errors.length) return fail(errors[0]);
  return done({ ...s, lines: [...s.lines, line] }, line.id);
}

export function disconnect(s: Scheme, lineId: string): EditResult {
  if (!findLine(s, lineId)) return fail(`No line called "${lineId}".`);
  return done({ ...s, lines: renumber(s.lines.filter((l) => l.id !== lineId)) });
}

export function setLineKind(s: Scheme, lineId: string, kind: LineKind): EditResult {
  return updateLine(s, lineId, (l) => {
    const next: Line = { ...l, kind };
    if (kind === 'resubmit') next.take = l.take ?? 'all';
    else delete next.take;
    return next;
  });
}

export function setLineK(s: Scheme, lineId: string, k: number): EditResult {
  return updateLine(s, lineId, (l) => {
    if (!hasK(l))
      return l.kind === 'passAll'
        ? 'Pass all takes everything, so it has no k.'
        : 'This Resubmit line passes all; switch it to Random k first.';
    return { ...l, k: clampK(k) };
  });
}

export function stepLineK(s: Scheme, lineId: string, steps: number): EditResult {
  const l = findLine(s, lineId);
  if (!l) return fail(`No line called "${lineId}".`);
  return setLineK(s, lineId, l.k + steps * E.kStep);
}

export function setResubmitTake(s: Scheme, lineId: string, take: 'all' | 'random'): EditResult {
  return updateLine(s, lineId, (l) => (l.kind === 'resubmit' ? { ...l, take } : 'Only Resubmit lines choose between pass all and Random k.'));
}

export function setLineOrder(s: Scheme, lineId: string, order: number): EditResult {
  const target = findLine(s, lineId);
  if (!target) return fail(`No line called "${lineId}".`);
  const group = s.lines.filter((l) => samePort(l, target) && l.id !== lineId).sort((a, b) => a.order - b.order);
  const pos = clamp(Math.round(order), 1, group.length + 1) - 1;
  group.splice(pos, 0, target);
  const newOrder = new Map(group.map((l, i) => [l.id, i + 1]));
  return done({
    ...s,
    lines: s.lines.map((l) => (newOrder.has(l.id) && newOrder.get(l.id) !== l.order ? { ...l, order: newOrder.get(l.id)! } : l)),
  });
}

export function setGrantSlots(s: Scheme, n: number): EditResult {
  return done({ ...s, grantSlots: clamp(Math.round(n), E.minGrantSlots, E.maxGrantSlots) });
}

/** Blocks a new line from this port could go to (as a line of `kind`, if given). */
export function connectTargets(s: Scheme, from: string, port: Port, kind?: LineKind): string[] {
  if (columnOf(s, from) === undefined || from === FUNDED_ID) return [];
  const candidates = [POOL_ID, ...s.reviewers.map((r) => r.id), FUNDED_ID];
  return candidates.filter((to) => connect(s, { from, port, to, kind }).ok);
}

export function blockWarnings(s: Scheme): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const r of s.reviewers) {
    const attached = (port: Port) => s.lines.some((l) => l.from === r.id && l.port === port);
    const w: string[] = [];
    if (!attached('all')) {
      if (!attached('accepted')) w.push('Accepted has no line, so those proposals are treated as rejected.');
      if (!attached('needsReview')) w.push('Needs Review has no line, so those proposals are treated as rejected.');
    }
    out[r.id] = w;
  }
  return out;
}

export type EditAction =
  | { type: 'addReviewer'; reviewerType: ReviewerType; column: number; insertColumn?: boolean }
  | { type: 'removeReviewer'; id: string }
  | { type: 'setReviewerType'; id: string; reviewerType: ReviewerType }
  | { type: 'moveReviewer'; id: string; column: number }
  | { type: 'setAcceptCut'; id: string; value: number }
  | { type: 'setRejectCut'; id: string; value: number }
  | ({ type: 'connect' } & ConnectRequest)
  | { type: 'disconnect'; lineId: string }
  | { type: 'setLineKind'; lineId: string; kind: LineKind }
  | { type: 'setLineK'; lineId: string; k: number }
  | { type: 'stepLineK'; lineId: string; steps: number }
  | { type: 'setResubmitTake'; lineId: string; take: 'all' | 'random' }
  | { type: 'setLineOrder'; lineId: string; order: number }
  | { type: 'setGrantSlots'; n: number };

/** Single entry point for the editor UI's reducer. */
export function applyEdit(s: Scheme, a: EditAction): EditResult {
  switch (a.type) {
    case 'addReviewer':
      return addReviewer(s, a.reviewerType, a.column, a.insertColumn);
    case 'removeReviewer':
      return removeReviewer(s, a.id);
    case 'setReviewerType':
      return setReviewerType(s, a.id, a.reviewerType);
    case 'moveReviewer':
      return moveReviewer(s, a.id, a.column);
    case 'setAcceptCut':
      return setAcceptCut(s, a.id, a.value);
    case 'setRejectCut':
      return setRejectCut(s, a.id, a.value);
    case 'connect':
      return connect(s, a);
    case 'disconnect':
      return disconnect(s, a.lineId);
    case 'setLineKind':
      return setLineKind(s, a.lineId, a.kind);
    case 'setLineK':
      return setLineK(s, a.lineId, a.k);
    case 'stepLineK':
      return stepLineK(s, a.lineId, a.steps);
    case 'setResubmitTake':
      return setResubmitTake(s, a.lineId, a.take);
    case 'setLineOrder':
      return setLineOrder(s, a.lineId, a.order);
    case 'setGrantSlots':
      return setGrantSlots(s, a.n);
  }
}
