import type { CSSProperties } from 'react';
import type { LineFlow } from '../sim/simulate';
import { FUNDED_ID, POOL_ID, type Scheme } from '../sim/types';
import { blockLabels } from '../screens/scheme/labels';
import { DOT_GAP_S, MAX_DOTS, TRAVEL_S, stageSeconds } from './flowTiming';

const COL = 236;
const ROW = 84;
const BOX_W = 132;
const BOX_H = 58;
const PAD = 12;
/** Break a block name into short lines for SVG text. */
function wrap(label: string, max = 18): string[] {
  const out: string[] = [];
  for (const word of label.split(' ')) {
    const last = out[out.length - 1];
    if (last && `${last} ${word}`.length <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** The year's proposals moving through the scheme, as dots along its lines. */
export function FlowDiagram(props: {
  scheme: Scheme;
  flow: Record<string, LineFlow>;
  reviewedBy: Record<string, number>;
  applied: number;
  funded: number;
  playing: boolean;
}) {
  const { scheme, flow, reviewedBy, applied, funded, playing } = props;
  const labels = blockLabels(scheme);
  const columns = Math.max(0, ...scheme.reviewers.map((r) => r.column));
  const rows = Math.max(1, ...Array.from({ length: columns }, (_, i) => scheme.reviewers.filter((r) => r.column === i + 1).length));
  const goesBack = scheme.lines.some((l) => l.kind === 'tryAgain');
  const width = PAD * 2 + (columns + 1) * COL + BOX_W;
  const boardH = rows * ROW;
  const height = boardH + (goesBack ? 40 : 0);

  const pos: Record<string, { col: number; x: number; y: number }> = {};
  const place = (id: string, col: number, row: number, of: number) => {
    pos[id] = { col, x: PAD + col * COL, y: (boardH * (row + 0.5)) / of };
  };
  place(POOL_ID, 0, 0, 1);
  for (let c = 1; c <= columns; c++) {
    const blocks = scheme.reviewers.filter((r) => r.column === c);
    blocks.forEach((r, i) => place(r.id, c, i, blocks.length));
  }
  place(FUNDED_ID, columns + 1, 0, 1);

  const lines = scheme.lines.flatMap((l) => {
    const a = pos[l.from];
    const b = pos[l.to];
    if (!a || !b) return [];
    const { total, elite } = flow[l.id] ?? { total: 0, elite: 0 };
    const back = l.kind === 'tryAgain';
    const x1 = a.x + BOX_W;
    const floor = boardH + 22;
    const d = back
      ? `M ${a.x + BOX_W / 2} ${a.y + BOX_H / 2} C ${a.x + BOX_W / 2} ${floor + 12}, ${b.x + BOX_W / 2} ${floor + 12}, ${b.x + BOX_W / 2} ${b.y + BOX_H / 2}`
      : `M ${x1} ${a.y} C ${(x1 + b.x) / 2} ${a.y}, ${(x1 + b.x) / 2} ${b.y}, ${b.x} ${b.y}`;
    const label = back ? { x: (a.x + b.x + BOX_W) / 2, y: floor } : { x: (x1 + b.x) / 2, y: (a.y + b.y) / 2 - 8 };
    return [{ id: l.id, back, d, label, total, elite, delay: a.col * stageSeconds(columns) }];
  });

  const summary =
    `${applied} applications. ` +
    scheme.reviewers.map((r) => `${labels[r.id]} read ${reviewedBy[r.id] ?? 0}. `).join('') +
    `${funded} funded.`;

  const box = (id: string, name: string, note: string, fixed = false) => {
    const p = pos[id]!;
    const text = wrap(name);
    const top = p.y - (text.length * 13) / 2 + 3;
    return (
      <g key={id} className={`flow__box${fixed ? ' flow__box--fixed' : ''}`}>
        <rect x={p.x} y={p.y - BOX_H / 2} width={BOX_W} height={BOX_H} />
        {text.map((t, i) => (
          <text key={t} x={p.x + BOX_W / 2} y={top + i * 13} className="flow__name">
            {t}
          </text>
        ))}
        <text x={p.x + BOX_W / 2} y={top + text.length * 13 + 1} className="flow__note">
          {note}
        </text>
      </g>
    );
  };

  return (
    <div className="flow">
      <svg viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.15 }} role="img" aria-label={summary}>
        {lines.map((l) => (
          <path key={l.id} d={l.d} className={`flow__line${l.back ? ' flow__line--back' : ''}`} />
        ))}
        {playing &&
          lines.map((l) => {
            const n = Math.min(MAX_DOTS, l.total);
            const eliteDots = l.total ? Math.round((l.elite / l.total) * n) : 0;
            return Array.from({ length: n }, (_, i) => {
              // Spread the elite-school dots evenly through the stream.
              const elite = Math.floor(((i + 1) * eliteDots) / n) > Math.floor((i * eliteDots) / n);
              return (
                <circle
                  key={`${l.id}-${i}`}
                  r={4}
                  className={`flow__dot${elite ? ' flow__dot--elite' : ''}`}
                  style={
                    {
                      offsetPath: `path('${l.d}')`,
                      animationDuration: `${TRAVEL_S}s`,
                      animationDelay: `${(l.delay + i * DOT_GAP_S).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              );
            });
          })}
        {box(POOL_ID, 'Application pool', `${applied} applied`, true)}
        {scheme.reviewers.map((r) => box(r.id, labels[r.id]!, `${reviewedBy[r.id] ?? 0} read`))}
        {box(FUNDED_ID, 'Funded', `${funded} ${funded === 1 ? 'grant' : 'grants'}`, true)}
        {lines.map((l) => (
          <text key={l.id} x={l.label.x} y={l.label.y} className="flow__count">
            {l.total}
            {l.back ? ' try again next year' : ''}
          </text>
        ))}
      </svg>
      <p className="flow__key">
        <span className="flow__swatch flow__swatch--elite" aria-hidden="true" /> From the five elite schools
        <span className="flow__swatch" aria-hidden="true" /> From everywhere else
      </p>
    </div>
  );
}
