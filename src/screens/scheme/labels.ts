import { schemeConfig } from '../../sim/config';
import { lineHasSize } from '../../game/schemeEditor';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type LineSize, type Port, type Scheme } from '../../sim/types';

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

export const SIZE_LABEL: Record<LineSize, string> = { few: 'Few', some: 'Some', many: 'Many' };
export const SIZE_ORDER: LineSize[] = ['few', 'some', 'many'];

const SIZE_NOTES: Record<'pool' | 'best' | 'lottery', Record<LineSize, string>> = {
  pool: {
    few: 'Cheap and quick, but most good work is never read.',
    some: 'A middle ground on cost. Plenty of good work is still never read.',
    many: 'Costs more and takes longer, but less good work goes unread.',
  },
  best: {
    few: 'Cheap and quick, but this block’s mistakes and biases nearly settle who wins.',
    some: 'A middle ground. The next reviewers can correct some of this block’s mistakes.',
    many: 'Costs more and takes longer, but the next reviewers can rescue work this block underrated.',
  },
  lottery: {
    few: 'Cheap and quick, but bad luck knocks out a lot of good work.',
    some: 'A middle ground. Bad luck still knocks out some good work.',
    many: 'Costs more and takes longer, but less good work is lost to bad luck.',
  },
};

/** What the line's current setting trades away, in a sentence. Null when there is nothing to choose. */
export function lineNote(l: Line): string | null {
  if (lineHasSize(l)) return SIZE_NOTES[l.from === POOL_ID ? 'pool' : l.kind === 'best' ? 'best' : 'lottery'][l.size];
  if (l.kind === 'best') return 'The top scores get the grants. Set how many grants on the Funded block.';
  if (l.kind === 'lottery') return 'A random draw gives out the grants. Set how many grants on the Funded block.';
  return null;
}

/** Short text drawn on the line itself. */
export function lineCaption(l: Line): string {
  return lineHasSize(l) ? `${KIND_LABEL[l.kind]} · ${SIZE_LABEL[l.size]}` : KIND_LABEL[l.kind];
}

export function lineName(s: Scheme, l: Line, labels = blockLabels(s)): string {
  const from = labels[l.from] ?? l.from;
  const port = l.port === 'out' ? '' : ` · ${PORT_LABEL[l.port]}`;
  return `Line: ${from}${port} → ${labels[l.to] ?? l.to}`;
}
