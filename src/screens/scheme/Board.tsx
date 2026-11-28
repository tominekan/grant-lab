import { Fragment, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { schemeConfig } from '../../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type Port, type ReviewerNode, type Scheme } from '../../sim/types';
import { maxColumn } from '../../game/schemeEditor';
import { REVIEWER_PORTS, PORT_LABEL, blockLabels, lineCaption, lineName, orderBadge } from './labels';

export interface Selection {
  block?: string;
  line?: string;
  connect?: { from: string; port: Port };
}

interface Props {
  scheme: Scheme;
  warnings: Record<string, string[]>;
  selection: Selection;
  onSelectBlock: (id: string) => void;
  onSelectLine: (id: string) => void;
  onConnect: (from: string, port: Port) => void;
  onGrantSlots: (delta: number) => void;
}

interface Pt {
  x: number;
  y: number;
}
interface Geometry {
  width: number;
  height: number;
  /** port key "id:port" -> dot centre */
  ports: Record<string, Pt>;
  /** block id -> left-edge midpoint and bottom-centre */
  left: Record<string, Pt>;
  bottom: Record<string, Pt>;
}

const EMPTY: Geometry = { width: 0, height: 0, ports: {}, left: {}, bottom: {} };

function measure(root: HTMLElement): Geometry {
  const base = root.getBoundingClientRect();
  const g: Geometry = { width: root.scrollWidth, height: root.scrollHeight, ports: {}, left: {}, bottom: {} };
  root.querySelectorAll<HTMLElement>('[data-port]').forEach((el) => {
    const r = el.getBoundingClientRect();
    g.ports[el.dataset.port!] = { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
  });
  root.querySelectorAll<HTMLElement>('[data-block]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const id = el.dataset.block!;
    g.left[id] = { x: r.left - base.left, y: r.top - base.top + r.height / 2 };
    g.bottom[id] = { x: r.left - base.left + r.width / 2, y: r.bottom - base.top };
  });
  return g;
}

const COLORS: Record<Line['kind'], string> = {
  top: 'var(--ink)',
  random: 'var(--ink)',
  lottery: 'var(--ink)',
  passAll: '#6b7280',
  secondChance: 'var(--orange)',
  resubmit: 'var(--navy)',
};
const DASH: Partial<Record<Line['kind'], string>> = {
  lottery: '2 4',
  secondChance: '7 4',
  resubmit: '7 4',
};

export function Board({ scheme, warnings, selection, onSelectBlock, onSelectLine, onConnect, onGrantSlots }: Props) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geometry>(EMPTY);
  const labels = blockLabels(scheme);

  const remeasure = useCallback(() => {
    if (!innerRef.current) return;
    const next = measure(innerRef.current);
    setGeo((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  useLayoutEffect(() => {
    remeasure();
  });
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    window.addEventListener('resize', remeasure);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(remeasure);
    ro?.observe(el);
    return () => {
      window.removeEventListener('resize', remeasure);
      ro?.disconnect();
    };
  }, [remeasure]);

  const cols = maxColumn(scheme);
  const columns = Array.from({ length: cols }, (_, i) => scheme.reviewers.filter((r) => r.column === i + 1));
  const portUsed = (id: string, port: Port) => scheme.lines.some((l) => l.from === id && l.port === port);
  const resubmitIds = scheme.lines.filter((l) => l.kind === 'resubmit').map((l) => l.id);

  const portRow = (id: string, port: Port, ownerLabel: string) => {
    const label = port === 'out' ? `Connect from ${ownerLabel}` : `Connect from ${ownerLabel} · ${PORT_LABEL[port]}`;
    const active = selection.connect?.from === id && selection.connect.port === port;
    const used = portUsed(id, port);
    return (
      <button
        key={port}
        type="button"
        aria-label={label}
        aria-pressed={active}
        className={`se-port se-port--${port}${used ? ' is-used' : ''}${active ? ' is-active' : ''}`}
        onClick={() => onConnect(id, port)}
      >
        <span className="se-port__label" aria-hidden="true">
          {port === 'out' ? 'Send out' : PORT_LABEL[port]}
        </span>
        <span className="se-port__dot" data-port={`${id}:${port}`} aria-hidden="true" />
      </button>
    );
  };

  interface Drawn {
    line: Line;
    d: string;
    mid: Pt;
    fan: boolean;
    arrowTip?: Pt;
  }
  const drawn: Drawn[] = [];
  for (const l of scheme.lines) {
    const from = geo.ports[`${l.from}:${l.port}`];
    if (!from) continue;
    const fan = scheme.lines.filter((x) => x.from === l.from && x.port === l.port).length > 1;
    if (l.kind === 'resubmit') {
      const pb = geo.bottom[POOL_ID];
      if (!pb) continue;
      const lane = geo.height - 14 - resubmitIds.indexOf(l.id) * 22;
      const xm = (from.x + pb.x) / 2;
      const d =
        `M ${from.x} ${from.y} C ${from.x + 50} ${from.y}, ${from.x + 50} ${lane}, ${xm} ${lane} ` +
        `C ${pb.x} ${lane}, ${pb.x} ${lane - 30}, ${pb.x} ${pb.y + 8}`;
      drawn.push({ line: l, d, mid: { x: xm, y: lane }, fan, arrowTip: { x: pb.x, y: pb.y + 8 } });
    } else {
      const to = geo.left[l.to];
      if (!to) continue;
      const xm = (from.x + to.x) / 2;
      const d = `M ${from.x} ${from.y} C ${xm} ${from.y}, ${xm} ${to.y}, ${to.x} ${to.y}`;
      drawn.push({ line: l, d, mid: { x: xm, y: (from.y + to.y) / 2 }, fan });
    }
  }

  return (
    <div className="se-board" tabIndex={-1}>
      <div className="se-board__inner" ref={innerRef}>
        <svg className="se-lines" width={geo.width} height={geo.height} aria-hidden="true">
          <defs>
            <marker id="se-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 1 L9 5 L0 9" fill="none" stroke="context-stroke" strokeWidth="1.5" />
            </marker>
          </defs>
          {drawn.map(({ line: l, d, arrowTip }) => {
            const color = COLORS[l.kind];
            return (
              <g key={l.id}>
                <path d={d} fill="none" stroke="transparent" strokeWidth="14" style={{ pointerEvents: 'stroke', cursor: 'pointer' }} onClick={() => onSelectLine(l.id)} />
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={selection.line === l.id ? 3.5 : 2}
                  strokeDasharray={DASH[l.kind]}
                  markerEnd={arrowTip ? undefined : 'url(#se-arrow)'}
                />
                {arrowTip && <path d={`M ${arrowTip.x - 6} ${arrowTip.y + 9} L ${arrowTip.x} ${arrowTip.y - 1} L ${arrowTip.x + 6} ${arrowTip.y + 9}`} fill="none" stroke={color} strokeWidth="2" />}
              </g>
            );
          })}
        </svg>
        {drawn.map(({ line: l, mid, fan }) => (
          <button
            key={l.id}
            type="button"
            className={`se-linelabel se-linelabel--${l.kind}${selection.line === l.id ? ' is-selected' : ''}`}
            style={{ left: mid.x, top: mid.y }}
            aria-label={`${lineName(scheme, l, labels)}, ${lineCaption(l)}`}
            aria-expanded={selection.line === l.id}
            onClick={() => onSelectLine(l.id)}
          >
            {fan && <span className="se-linelabel__order">{orderBadge(l.order)}</span>}
            <span>{lineCaption(l)}</span>
          </button>
        ))}

        <section className="se-col se-col--fixed">
          <span className="label">Pool</span>
          <div role="group" aria-label="Application pool" data-block={POOL_ID} className="se-block se-block--pool">
            <span className="se-block__fixed label">Fixed</span>
            <span className="se-block__name">Application pool</span>
            <span className="se-block__meta">New applications each year</span>
            <div className="se-ports">{portRow(POOL_ID, 'out', 'Application pool')}</div>
          </div>
        </section>

        {columns.map((blocks, i) => (
          <section className="se-col" key={i}>
            <span className="label">Column {i + 1}</span>
            {blocks.map((r) => (
              <BlockNode
                key={r.id}
                node={r}
                label={labels[r.id]!}
                warnings={warnings[r.id] ?? []}
                selected={selection.block === r.id}
                onSettings={() => onSelectBlock(r.id)}
                portRow={portRow}
              />
            ))}
          </section>
        ))}

        <section className="se-col se-col--fixed">
          <span className="label">Funded</span>
          <div role="group" aria-label="Funded" data-block={FUNDED_ID} className="se-block se-block--funded">
            <span className="se-block__fixed label">Fixed</span>
            <span className="se-block__name">Funded</span>
            <div className="se-slots">
              <button type="button" aria-label="Decrease grant slots" disabled={scheme.grantSlots <= schemeConfig.editor.minGrantSlots} onClick={() => onGrantSlots(-1)}>
                −
              </button>
              <span className="se-slots__n">
                <b>{scheme.grantSlots}</b> {scheme.grantSlots === 1 ? 'slot' : 'slots'}
              </span>
              <button type="button" aria-label="Increase grant slots" disabled={scheme.grantSlots >= schemeConfig.editor.maxGrantSlots} onClick={() => onGrantSlots(1)}>
                +
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function BlockNode(props: {
  node: ReviewerNode;
  label: string;
  warnings: string[];
  selected: boolean;
  onSettings: () => void;
  portRow: (id: string, port: Port, label: string) => React.ReactNode;
}) {
  const { node, label, warnings, selected, onSettings, portRow } = props;
  const t = schemeConfig.blocks[node.type];
  return (
    <div role="group" aria-label={label} data-block={node.id} className={`se-block${selected ? ' is-selected' : ''}`}>
      <div className="se-block__top">
        <span className="se-block__name">{label}</span>
        <button type="button" className="se-block__gear" aria-label={`${label} settings`} aria-expanded={selected} onClick={onSettings}>
          Edit
        </button>
      </div>
      <span className="se-block__meta">
        C{t.C} S{t.S} Q{t.Q} D{t.D}
      </span>
      <div className="se-ports">{REVIEWER_PORTS.map((p) => portRow(node.id, p, label))}</div>
      {warnings.length > 0 && (
        <p className="se-block__warn">
          {warnings.map((w, i) => (
            <Fragment key={w}>
              {i > 0 && <br />}
              {w}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
