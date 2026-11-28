import { schemeConfig } from '../../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type Port, type Scheme } from '../../sim/types';

/** Display labels: the first block of a type is plain, later ones get " 2", " 3" ... */
export function blockLabels(s: Scheme): Record<string, string> {
  const out: Record<string, string> = { [POOL_ID]: 'Application pool', [FUNDED_ID]: 'Funded' };
  const seen: Record<string, number> = {};
  for (const r of s.reviewers) {
    const n = (seen[r.type] = (seen[r.type] ?? 0) + 1);
    const base = schemeConfig.blocks[r.type].label;
    out[r.id] = n > 1 ? `${base} ${n}` : base;
  }
  return out;
}

export const PORT_LABEL: Record<Port, string> = {
  out: '',
  all: 'All',
  accepted: 'Accepted',
  needsReview: 'Needs Review',
  rejected: 'Rejected',
};

export const REVIEWER_PORTS: Exclude<Port, 'out'>[] = ['all', 'accepted', 'needsReview', 'rejected'];

export const KIND_LABEL: Record<LineKind, string> = {
  top: 'Top k',
  random: 'Random k',
  lottery: 'Lottery k',
  passAll: 'Pass all',
  secondChance: 'Second-chance',
  resubmit: 'Resubmit next year',
};

export const KIND_ORDER: LineKind[] = ['top', 'random', 'lottery', 'passAll', 'secondChance', 'resubmit'];

export function lineHasK(l: Line): boolean {
  return l.kind !== 'passAll' && !(l.kind === 'resubmit' && l.take !== 'random');
}

/** Short text drawn on the line itself. */
export function lineCaption(l: Line): string {
  const k = lineHasK(l) ? `k = ${l.k}` : '';
  switch (l.kind) {
    case 'top':
      return `top, ${k}`;
    case 'random':
      return `random, ${k}`;
    case 'lottery':
      return `lottery, ${k}`;
    case 'passAll':
      return 'pass all';
    case 'secondChance':
      return `second chance, ${k}`;
    case 'resubmit':
      return l.take === 'random' ? `next year · random, ${k}` : 'next year · pass all';
  }
}

export function lineName(s: Scheme, l: Line, labels = blockLabels(s)): string {
  const from = labels[l.from] ?? l.from;
  const port = l.port === 'out' ? '' : ` · ${PORT_LABEL[l.port]}`;
  return `Line: ${from}${port} → ${labels[l.to] ?? l.to}`;
}

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
export const orderBadge = (n: number) => CIRCLED[n - 1] ?? `(${n})`;
