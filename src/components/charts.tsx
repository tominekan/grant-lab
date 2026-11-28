import type { ChartSpec } from '../game/views';

type Bars = Extract<ChartSpec, { kind: 'bars' }>;
type Line = Extract<ChartSpec, { kind: 'line' }>;

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Horizontal bars. Widths are inline percentages of the track; values are clamped to 0–1. */
export function BarChart({ spec }: { spec: Bars }) {
  const label = spec.rows.length
    ? `${spec.title}: ${spec.rows.map((r) => `${r.label} ${r.display}`).join('; ')}.`
    : `${spec.title}: no data.`;
  return (
    <div className="bar-chart" role="img" aria-label={label}>
      <span className="bar-chart__title">{spec.title}</span>
      {spec.rows.length === 0 && <span className="bar-chart__empty">Nothing to show yet.</span>}
      {spec.rows.map((r, i) => (
        <div className="bar-chart__row" key={`${i}-${r.label}`}>
          <span className="bar-chart__label">{r.label}</span>
          <div className="bar-chart__track">
            <div
              className={`bar-chart__fill bar-chart__fill--${r.tone}`}
              style={{ width: `${clamp01(r.value) * 100}%` }}
            />
          </div>
          <span className="bar-chart__value">{r.display}</span>
        </div>
      ))}
    </div>
  );
}

const W = 480;
const H = 260;
const M = { l: 44, r: 20, t: 18, b: 34 };

/** A hand-drawn SVG line chart. y is 0–1, x is the year. Optional floorLabel marks the 0 line. */
export function LineChart({ spec, floorLabel }: { spec: Line; floorLabel?: string }) {
  const pts = spec.points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const fmt = (y: number) => (spec.yFormat === 'percent' ? `${Math.round(y * 100)}%` : `${Math.round(y * 100)}`);
  const xs = pts.map((p) => p.x);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const innerW = W - M.l - M.r;
  const innerH = H - M.t - M.b;
  const sx = (x: number) => (xMax === xMin ? M.l + innerW / 2 : M.l + ((x - xMin) / (xMax - xMin)) * innerW);
  const sy = (y: number) => M.t + (1 - clamp01(y)) * innerH;
  const coords = pts.map((p) => [sx(p.x), sy(p.y)] as const);
  const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const ys = pts.map((p) => p.y);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const label = first
    ? `${spec.title}. Line chart with ${pts.length} points, from ${first.x} to ${last.x}. ` +
      `Starts at ${fmt(first.y)}, ends at ${fmt(last.y)}, lowest ${fmt(Math.min(...ys))}, highest ${fmt(Math.max(...ys))}.`
    : `${spec.title}. Line chart with no data.`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <svg className="line-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'line-chart__axis' : 'line-chart__grid'} />
          <text x={M.l - 8} y={sy(t) + 4} textAnchor="end" className="line-chart__tick">
            {fmt(t)}
          </text>
        </g>
      ))}
      {floorLabel && (
        <g>
          <line x1={M.l} x2={W - M.r} y1={sy(0)} y2={sy(0)} className="line-chart__floor" />
          <text x={W - M.r} y={sy(0) - 6} textAnchor="end" className="line-chart__floor-label">
            {floorLabel}
          </text>
        </g>
      )}
      {pts.map((p, i) => (
        <text key={i} x={sx(p.x)} y={H - 12} textAnchor="middle" className="line-chart__tick">
          {p.x}
        </text>
      ))}
      {coords.length > 1 && <path d={d} className="line-chart__line" />}
      {coords.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === coords.length - 1 ? 4.5 : 3} className="line-chart__dot" />
      ))}
      {last && (
        <text
          x={coords[coords.length - 1][0]}
          y={coords[coords.length - 1][1] - 10}
          textAnchor="end"
          className="line-chart__end"
        >
          {fmt(last.y)}
        </text>
      )}
    </svg>
  );
}
