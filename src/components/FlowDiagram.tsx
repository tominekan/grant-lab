import type { CSSProperties } from 'react';
import type { LineFlow } from '../sim/simulate';
import { FUNDED_ID, POOL_ID, type Scheme } from '../sim/types';
import { blockLabels } from '../screens/scheme/labels';
import { ELITE, ELSEWHERE, SchoolDot } from './SchoolDot';
import { useMedia } from './useMedia';
import { DOT_GAP_S, MAX_DOTS, TRAVEL_S, stageSeconds } from './flowTiming';

const PAD = 12;

/**
 * The diagram runs left to right, or top to bottom on a phone. "Main" is the way the proposals travel and
 * "cross" is the other way: `step` is from one column to the next, `pitch` from one block to its neighbor,
 * `lane` is the space a line that skips a column gets beside the blocks, and `apart` keeps two lines
 * between the same two blocks from covering each other. Names wrap at `chars`.
 */
const ACROSS = { boxW: 132, boxH: 58, chars: 18, step: 236, pitch: 84, lane: 22, apart: 26 };
const DOWN = { boxW: 112, boxH: 64, chars: 16, step: 116, pitch: 118, lane: 30, apart: 44 };

/** Break a block name into short lines for SVG text. */
function wrap(label: string, max: number): string[] {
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
  const down = useMedia('(max-width: 720px)');
  const { boxW, boxH, chars, step, pitch, lane: laneSize, apart } = down ? DOWN : ACROSS;
  const boxMain = down ? boxH : boxW;

  /** Where each block starts along the main axis, and its middle on the cross axis. */
  const pos: Record<string, { col: number; main: number; cross: number }> = {};
  const place = (id: string, col: number, row: number, of: number) => {
    pos[id] = { col, main: PAD + col * step, cross: (rows * pitch * (row + 0.5)) / of };
  };
  place(POOL_ID, 0, 0, 1);
  for (let c = 1; c <= columns; c++) {
    const blocks = scheme.reviewers.filter((r) => r.column === c);
    blocks.forEach((r, i) => place(r.id, c, i, blocks.length));
  }
  place(FUNDED_ID, columns + 1, 0, 1);

  const xy = (main: number, cross: number) => (down ? { x: cross, y: main } : { x: main, y: cross });
  const at = (main: number, cross: number) => {
    const { x, y } = xy(main, cross);
    return `${x} ${y}`;
  };
  /** Lines that skip a column, in the order of their lanes beside the blocks. */
  const skipping = scheme.lines.filter((l) => (pos[l.to]?.col ?? 0) - (pos[l.from]?.col ?? 0) > 1);
  const lines = scheme.lines.flatMap((l) => {
    const a = pos[l.from];
    const b = pos[l.to];
    if (!a || !b) return [];
    const { total, elite } = flow[l.id] ?? { total: 0, elite: 0 };
    const twins = scheme.lines.filter((t) => t.from === l.from && t.to === l.to);
    const shift = (twins.indexOf(l) - (twins.length - 1) / 2) * apart;
    const [from, to] = [a.cross + shift, b.cross + shift];
    const [start, end] = [a.main + boxMain, b.main];
    const half = (step - boxMain) / 2;
    let d = `M ${at(start, from)} C ${at((start + end) / 2, from)}, ${at((start + end) / 2, to)}, ${at(end, to)}`;
    let middle = (from + to) / 2;
    if (skipping.includes(l)) {
      const lane = (middle = rows * pitch + laneSize * (skipping.indexOf(l) + 0.5));
      d =
        `M ${at(start, from)} C ${at(start + half, from)}, ${at(start + half, lane)}, ${at(start + 2 * half, lane)} ` +
        `L ${at(end - 2 * half, lane)} C ${at(end - half, lane)}, ${at(end - half, to)}, ${at(end, to)}`;
    }
    const spot = xy((start + end) / 2, middle);
    const label = down ? { x: spot.x + 16, y: spot.y + 4 } : { x: spot.x, y: spot.y - 8 };
    return [{ id: l.id, d, label, total, elite, delay: a.col * stageSeconds(columns) }];
  });
  const mainSize = PAD * 2 + (columns + 1) * step + boxMain;
  // The count sits to the right of a line that runs down, so the last lane needs room for it.
  const crossSize = rows * pitch + skipping.length * laneSize + (down && skipping.length ? 16 : 0);
  const { x: width, y: height } = xy(mainSize, crossSize);

  const summary =
    `${applied} applications. ` +
    scheme.reviewers.map((r) => `${labels[r.id]} read ${reviewedBy[r.id] ?? 0}. `).join('') +
    `${funded} funded.`;

  const box = (id: string, name: string, note: string, fixed = false) => {
    const p = pos[id]!;
    const { x, y } = xy(p.main + boxMain / 2, p.cross);
    const text = wrap(name, chars);
    const top = y - (text.length * 13) / 2 + 3;
    return (
      <g key={id} className={`flow__box${fixed ? ' flow__box--fixed' : ''}`}>
        <rect x={x - boxW / 2} y={y - boxH / 2} width={boxW} height={boxH} />
        {text.map((t, i) => (
          <text key={t} x={x} y={top + i * 13} className="flow__name">
            {t}
          </text>
        ))}
        <text x={x} y={top + text.length * 13 + 1} className="flow__note">
          {note}
        </text>
      </g>
    );
  };

  return (
    <div className="flow">
      <svg viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.15 }} role="img" aria-label={summary}>
        {lines.map((l) => (
          <path key={l.id} d={l.d} className="flow__line" />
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
          </text>
        ))}
      </svg>
      <p className="flow__key">
        <SchoolDot elite /> {ELITE}
        <SchoolDot elite={false} /> {ELSEWHERE}
      </p>
    </div>
  );
}
