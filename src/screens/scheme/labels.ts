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
  reviewed: 'Reviewed',
  turnedDown: 'Turned down',
};

export const REVIEWER_PORTS: Exclude<Port, 'out'>[] = ['reviewed', 'turnedDown'];

export const KIND_LABEL: Record<LineKind, string> = {
  best: 'Best',
  lottery: 'Lottery',
  everyone: 'Everyone',
  tryAgain: 'Try again next year',
};

/** Also the order lines from the same output pick in. */
export const KIND_ORDER: LineKind[] = ['best', 'lottery', 'everyone', 'tryAgain'];

export function lineHasK(l: Line): boolean {
  return l.kind !== 'everyone' && !(l.kind === 'tryAgain' && l.take !== 'random');
}

/** Short text drawn on the line itself. */
export function lineCaption(l: Line): string {
  switch (l.kind) {
    case 'best':
      return `Best ${l.k}`;
    case 'lottery':
      return `Lottery: ${l.k}`;
    case 'everyone':
      return 'Everyone';
    case 'tryAgain':
      return l.take === 'random' ? `Try again next year: ${l.k}` : 'Try again next year';
  }
}

export function lineName(s: Scheme, l: Line, labels = blockLabels(s)): string {
  const from = labels[l.from] ?? l.from;
  const port = l.port === 'out' ? '' : ` · ${PORT_LABEL[l.port]}`;
  return `Line: ${from}${port} → ${labels[l.to] ?? l.to}`;
}
