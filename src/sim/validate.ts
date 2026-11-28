import { schemeConfig } from './config';
import { FUNDED_ID, POOL_ID, type Line, type Scheme } from './types';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

const REVIEWER_PORTS = new Set(['all', 'accepted', 'needsReview', 'rejected']);

/** Display name of a block, for error messages. */
export function blockLabel(scheme: Scheme, id: string): string {
  if (id === POOL_ID) return 'Application pool';
  if (id === FUNDED_ID) return 'Funded';
  const r = scheme.reviewers.find((n) => n.id === id);
  return r ? schemeConfig.blocks[r.type].label : id;
}

/** Board column: the pool is column 0, Funded is always last. Undefined for unknown ids. */
export function columnOf(scheme: Scheme, id: string): number | undefined {
  if (id === POOL_ID) return 0;
  if (id === FUNDED_ID) return Infinity;
  return scheme.reviewers.find((n) => n.id === id)?.column;
}

/**
 * Everything wrong with one line on its own. Shared by validateScheme (on Save) and the
 * editor (which refuses to create a line that has errors).
 */
export function lineErrors(scheme: Scheme, line: Line): string[] {
  const errors: string[] = [];
  const isReviewer = (id: string) => scheme.reviewers.some((n) => n.id === id);
  const exists = (id: string) => id === POOL_ID || id === FUNDED_ID || isReviewer(id);
  const where = `${blockLabel(scheme, line.from)} → ${blockLabel(scheme, line.to)}`;

  if (!exists(line.from) || !exists(line.to)) return [`A line points at a block that doesn't exist (${where}).`];
  if (line.from === FUNDED_ID) errors.push('Nothing can leave Funded.');
  if (line.from === line.to) errors.push(`${blockLabel(scheme, line.from)} can't send proposals to itself.`);

  if (line.from === POOL_ID) {
    if (line.port !== 'out') errors.push('Lines from the Application pool must use its output.');
    if (line.kind !== 'random' && line.kind !== 'passAll')
      errors.push('Only Random k or Pass all can leave the Application pool: nothing has been scored yet.');
  } else if (isReviewer(line.from) && !REVIEWER_PORTS.has(line.port)) {
    errors.push(`${where}: unknown port.`);
  }

  if (line.kind === 'resubmit') {
    if (line.port !== 'needsReview' && line.port !== 'rejected')
      errors.push(`${where}: Resubmit next year can only start from Needs Review or Rejected.`);
    if (line.to !== POOL_ID) errors.push(`${where}: Resubmit next year can only go back to the Application pool.`);
  } else {
    if (line.to === POOL_ID) errors.push(`${where}: only Resubmit next year can go back to the Application pool.`);
    if (line.kind === 'secondChance') {
      if (line.port !== 'rejected') errors.push(`${where}: a second-chance pool can only start from a Rejected port.`);
      if (!isReviewer(line.to)) errors.push(`${where}: a second-chance pool must go to a different reviewer block.`);
    }
    const fromCol = columnOf(scheme, line.from)!;
    const toCol = columnOf(scheme, line.to)!;
    if (line.to !== POOL_ID && line.from !== line.to && toCol <= fromCol)
      errors.push(`${where}: lines must point to a column further right.`);
  }
  return errors;
}

/** Checks the graph rules. Called when the player presses Save scheme. */
export function validateScheme(scheme: Scheme): ValidationResult {
  const errors: string[] = [];
  const exists = (id: string) => columnOf(scheme, id) !== undefined;

  for (const r of scheme.reviewers) {
    const name = blockLabel(scheme, r.id);
    if (!(r.column >= 1)) errors.push(`${name} must sit in a reviewer column.`);
    if (!(0 <= r.rejectCut && r.rejectCut <= r.acceptCut && r.acceptCut <= 1))
      errors.push(`${name}: cut-offs must satisfy 0 ≤ Reject ≤ Accept ≤ 1.`);
  }

  for (const line of scheme.lines) errors.push(...lineErrors(scheme, line));

  // Same-year graph: every line except Resubmit.
  const sameYear = scheme.lines.filter((l) => l.kind !== 'resubmit' && exists(l.from) && exists(l.to));

  for (const r of scheme.reviewers) {
    if (!sameYear.some((l) => l.to === r.id))
      errors.push(`${blockLabel(scheme, r.id)} has no incoming line, so it never sees any proposals.`);
  }

  if (hasCycle(scheme, sameYear))
    errors.push('Proposals go around in a loop within the same year. Only Resubmit next year may go back.');

  if (!reaches(POOL_ID, FUNDED_ID, sameYear)) errors.push('There is no path from the Application pool to Funded.');

  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

function hasCycle(scheme: Scheme, lines: Scheme['lines']): boolean {
  const ids = [POOL_ID, FUNDED_ID, ...scheme.reviewers.map((r) => r.id)];
  const state = new Map<string, 0 | 1 | 2>(ids.map((id) => [id, 0]));
  const visit = (id: string): boolean => {
    state.set(id, 1);
    for (const l of lines) {
      if (l.from !== id) continue;
      const s = state.get(l.to);
      if (s === 1) return true;
      if (s === 0 && visit(l.to)) return true;
    }
    state.set(id, 2);
    return false;
  };
  return ids.some((id) => state.get(id) === 0 && visit(id));
}

function reaches(from: string, to: string, lines: Scheme['lines']): boolean {
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === to) return true;
    for (const l of lines)
      if (l.from === id && !seen.has(l.to)) {
        seen.add(l.to);
        stack.push(l.to);
      }
  }
  return false;
}

/** Same-year processing order (pool first, Funded last). Assumes a valid scheme. */
export function topoOrder(scheme: Scheme): string[] {
  const lines = scheme.lines.filter((l) => l.kind !== 'resubmit');
  const ids = [POOL_ID, ...scheme.reviewers.map((r) => r.id), FUNDED_ID];
  const indeg = new Map(ids.map((id) => [id, 0]));
  for (const l of lines) indeg.set(l.to, (indeg.get(l.to) ?? 0) + 1);
  const queue = ids.filter((id) => indeg.get(id) === 0);
  const out: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    out.push(id);
    for (const l of lines)
      if (l.from === id) {
        indeg.set(l.to, indeg.get(l.to)! - 1);
        if (indeg.get(l.to) === 0) queue.push(l.to);
      }
  }
  return out;
}
