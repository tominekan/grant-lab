import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { schemeConfig, type ReviewerType } from '../../sim/config';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type Port, type ReviewerNode, type Scheme } from '../../sim/types';
import { connectTargets, maxColumn, setLineKind } from '../../game/schemeEditor';
import { LANE, routeLine, type Box, type Pt } from './route';
import { UndoIcon } from '../../components/Icons';
import { MAX_ZOOM, MIN_ZOOM, useZoom } from './useZoom';
import { REVIEWER_PORTS, PORT_LABEL, blockLabels, lineCaption, lineName } from './labels';

export interface Selection {
  block?: string;
  line?: string;
  /** A port whose "Send to" list is open; `kind` when a line type was dropped on it. */
  connect?: { from: string; port: Port; kind?: LineKind };
}

/** What is being dragged from the palette: a reviewer block or a line type. */
export type Drag = { what: 'block'; type: ReviewerType } | { what: 'line'; kind: LineKind };

interface Props {
  scheme: Scheme;
  dragging: Drag | null;
  onDropBlock: (column: number, insert: boolean) => void;
  /** A line type dropped on an existing line. */
  onRetypeLine: (lineId: string) => void;
  /** A line type dropped on a port. */
  onStartLine: (from: string, port: Port) => void;
  warnings: Record<string, string[]>;
  selection: Selection;
  onSelectBlock: (id: string) => void;
  onSelectLine: (id: string) => void;
  onConnect: (from: string, port: Port) => void;
  /** A line drawn by dragging from a port and releasing over block `to`. */
  onWire: (from: string, port: Port, to: string) => void;
  onGrantSlots: (delta: number) => void;
  /** Missing when there is nothing to undo or redo. */
  onUndo?: () => void;
  onRedo?: () => void;
}

interface Geometry {
  width: number;
  height: number;
  /** port key "id:port" -> dot centre */
  ports: Record<string, Pt>;
  boxes: Record<string, Box>;
}

/** How far the pointer must move after pressing a port before the press becomes a drag. */
const WIRE_START_PX = 6;

/** The block under a viewport point, if any. */
function blockAt(x: number, y: number): string | null {
  return document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-block]')?.dataset.block ?? null;
}

const EMPTY: Geometry = { width: 0, height: 0, ports: {}, boxes: {} };

/** Where everything is on the unzoomed board, in pixels from its corner. */
function measure(root: HTMLElement, zoom: number): Geometry {
  const base = root.getBoundingClientRect();
  const on = (px: number) => Math.round((px / zoom) * 10) / 10;
  const g: Geometry = { width: root.scrollWidth, height: root.scrollHeight, ports: {}, boxes: {} };
  root.querySelectorAll<HTMLElement>('[data-port]').forEach((el) => {
    const r = el.getBoundingClientRect();
    g.ports[el.dataset.port!] = { x: on(r.left - base.left + r.width / 2), y: on(r.top - base.top + r.height / 2) };
  });
  root.querySelectorAll<HTMLElement>('[data-block]').forEach((el) => {
    const r = el.getBoundingClientRect();
    g.boxes[el.dataset.block!] = {
      left: on(r.left - base.left),
      right: on(r.right - base.left),
      top: on(r.top - base.top),
      bottom: on(r.bottom - base.top),
    };
  });
  return g;
}

const COLORS: Record<LineKind, string> = {
  best: 'var(--ink)',
  lottery: 'var(--ink)',
  everyone: '#6b7280',
};
const DASH: Partial<Record<LineKind, string>> = {
  lottery: '2 4',
};

export function Board({ scheme, dragging, onDropBlock, onRetypeLine, onStartLine, warnings, selection, onSelectBlock, onSelectLine, onConnect, onWire, onGrantSlots, onUndo, onRedo }: Props) {
  const innerRef = useRef<HTMLDivElement>(null);
  const { scroller, zoom, shown, zoomIn, zoomOut, reset } = useZoom(innerRef);
  const [geo, setGeo] = useState<Geometry>(EMPTY);
  const [hover, setHover] = useState<string | null>(null);
  // A drag that ends without a drop (Esc, or released off the board) must not leave a slot highlighted.
  if (!dragging && hover) setHover(null);
  const [wire, setWire] = useState<{ from: string; port: Port; at: Pt; over: string | null } | null>(null);
  const stopWire = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  const labels = blockLabels(scheme);
  useEffect(() => () => stopWire.current?.(), []);

  /** Press on a port: a click if the pointer stays put, a wire to whatever block it is released over otherwise. */
  const pressPort = (e: React.PointerEvent<HTMLElement>, from: string, port: Port) => {
    if (e.button !== 0) return;
    // Touch captures the pointer to the port; release it so moves report the element underneath.
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < WIRE_START_PX) return;
      moved = true;
      const base = innerRef.current!.getBoundingClientRect();
      setWire({ from, port, at: { x: (ev.clientX - base.left) / shown.current, y: (ev.clientY - base.top) / shown.current }, over: blockAt(ev.clientX, ev.clientY) });
    };
    const up = (ev: PointerEvent) => {
      stop();
      if (!moved) return;
      // The browser may follow this with a click on the port; it belongs to the drag, not to the list.
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false));
      const to = blockAt(ev.clientX, ev.clientY);
      if (to && to !== from) onWire(from, port, to);
    };
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && stop();
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('keydown', key);
      stopWire.current = null;
      setWire(null);
    };
    stopWire.current?.();
    stopWire.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', key);
  };
  const wireTargets = wire ? connectTargets(scheme, wire.from, wire.port) : [];
  const wireStart = wire ? geo.ports[`${wire.from}:${wire.port}`] : undefined;
  const wireClass = (id: string) =>
    !wireTargets.includes(id) ? '' : wire!.over === id ? ' is-wire-target is-wire-over' : ' is-wire-target';

  const remeasure = useCallback(() => {
    if (!innerRef.current) return;
    const next = measure(innerRef.current, shown.current);
    setGeo((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [shown]);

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

  const blockDrag = dragging?.what === 'block';
  const lineKind = dragging?.what === 'line' ? dragging.kind : null;

  /** Shared drag-and-drop props for anything on the board that can take a palette drop. */
  const dropProps = (key: string, accepts: boolean, drop: () => void) => {
    return {
      className: accepts ? ` is-drop-target${hover === key ? ' is-drop-over' : ''}` : '',
      onDragOver: (e: React.DragEvent) => {
        if (!accepts) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        setHover(key);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
        setHover((h) => (h === key ? null : h));
      },
      onDrop: (e: React.DragEvent) => {
        if (!accepts) return;
        e.preventDefault();
        setHover(null);
        drop();
      },
    };
  };
  const gapZone = (n: number) => {
    const { className, ...handlers } = dropProps(`gap${n}`, true, () => onDropBlock(n, true));
    return <div className={`se-gap${className}`} data-drop-gap={n} aria-hidden="true" {...handlers} />;
  };

  const lineDrop = (id: string) =>
    dropProps(`line:${id}`, lineKind !== null && setLineKind(scheme, id, lineKind).ok, () => onRetypeLine(id));

  const cols = maxColumn(scheme);
  const columns = Array.from({ length: cols }, (_, i) => scheme.reviewers.filter((r) => r.column === i + 1));
  const portUsed = (id: string, port: Port) => scheme.lines.some((l) => l.from === id && l.port === port);

  const portRow = (id: string, port: Port, ownerLabel: string) => {
    const label = port === 'out' ? `Connect from ${ownerLabel}` : `Connect from ${ownerLabel} · ${PORT_LABEL[port]}`;
    const active = selection.connect?.from === id && selection.connect.port === port;
    const used = portUsed(id, port);
    const canStart = lineKind !== null && connectTargets(scheme, id, port, lineKind).length > 0;
    const { className: dropClass, ...drop } = dropProps(`port:${id}:${port}`, canStart, () => onStartLine(id, port));
    return (
      <button
        key={port}
        type="button"
        aria-label={label}
        aria-pressed={active}
        className={`se-port se-port--${port}${used ? ' is-used' : ''}${active ? ' is-active' : ''}${dropClass}`}
        {...drop}
        onPointerDown={(e) => pressPort(e, id, port)}
        onClick={() => !suppressClick.current && onConnect(id, port)}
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
  }
  const drawn: Drawn[] = [];
  const columnBoxes = columns.map((blocks) => blocks.flatMap((r) => geo.boxes[r.id] ?? []));
  const taken: number[][] = columns.map(() => []);
  const columnOf = (id: string) => (id === POOL_ID ? 0 : id === FUNDED_ID ? cols + 1 : scheme.reviewers.find((r) => r.id === id)!.column);
  for (const l of scheme.lines) {
    const from = geo.ports[`${l.from}:${l.port}`];
    const box = geo.boxes[l.to];
    if (!from || !box) continue;
    // Column n is at index n - 1, so this is every column strictly between the two ends.
    const between = [columnOf(l.from), columnOf(l.to) - 1] as const;
    // A column just added has no measurements until the next pass, so there is nothing to steer around yet.
    if (columnBoxes.slice(...between).some((boxes) => boxes.length === 0)) continue;
    // A block's two outputs can feed the same block: arrive side by side, so the labels don't overlap.
    const paired = scheme.lines.some((o) => o !== l && o.from === l.from && o.to === l.to);
    const shift = paired ? (l.port === 'passed' ? -LANE / 2 : LANE / 2) : 0;
    const to = { x: box.left, y: (box.top + box.bottom) / 2 + shift };
    drawn.push({ line: l, ...routeLine(from, to, columnBoxes.slice(...between), taken.slice(...between)) });
  }

  return (
    <>
      <div className={`se-board${wire ? ' se-board--wiring' : ''}`} tabIndex={-1} ref={scroller}>
        <div className="se-board__inner" ref={innerRef} style={{ transform: `scale(${zoom})`, minWidth: `${100 / zoom}%` }}>
          <svg className="se-lines" width={geo.width} height={geo.height} aria-hidden="true">
            <defs>
              <marker id="se-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 1 L9 5 L0 9" fill="none" stroke="context-stroke" strokeWidth="1.5" strokeDasharray="none" />
              </marker>
            </defs>
            {drawn.map(({ line: l, d }) => {
              const color = COLORS[l.kind];
              const { className: _, ...drop } = lineDrop(l.id);
              return (
                <g key={l.id}>
                  <path d={d} fill="none" stroke="transparent" strokeWidth="14" style={{ pointerEvents: 'stroke', cursor: 'pointer' }} onClick={() => onSelectLine(l.id)} {...drop} />
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={selection.line === l.id ? 3.5 : 2}
                    strokeDasharray={DASH[l.kind]}
                    markerEnd="url(#se-arrow)"
                  />
                </g>
              );
            })}
            {wireStart && <path className="se-wire" d={`M ${wireStart.x} ${wireStart.y} L ${wire!.at.x} ${wire!.at.y}`} />}
          </svg>
          {drawn.map(({ line: l, mid }) => {
            const { className: dropClass, ...drop } = lineDrop(l.id);
            return (
              <button
                key={l.id}
                type="button"
                className={`se-linelabel se-linelabel--${l.kind}${selection.line === l.id ? ' is-selected' : ''}${dropClass}`}
                style={{ left: mid.x, top: mid.y }}
                aria-label={`${lineName(scheme, l, labels)}, ${lineCaption(l)}`}
                aria-expanded={selection.line === l.id}
                onClick={() => onSelectLine(l.id)}
                {...drop}
              >
                {lineCaption(l)}
              </button>
            );
          })}

          <section className="se-col se-col--fixed">
            <div role="group" aria-label="Application pool" data-block={POOL_ID} className={`se-block se-block--pool${wireClass(POOL_ID)}`}>
              <span className="se-block__name">Application pool</span>
              <span className="se-block__meta">About {schemeConfig.proposals.basePerYear} a year</span>
              <div className="se-ports">{portRow(POOL_ID, 'out', 'Application pool')}</div>
            </div>
          </section>

          {blockDrag && cols === 0 && gapZone(1)}
          {columns.map((blocks, i) => {
            const { className, ...handlers } = dropProps(`col${i + 1}`, blockDrag, () => onDropBlock(i + 1, false));
            return (
              <Fragment key={i}>
                {blockDrag && gapZone(i + 1)}
                <section className={`se-col${className}`} data-drop-column={i + 1} {...handlers}>
                  <span className="label">Column {i + 1}</span>
                  {blocks.map((r) => (
                    <BlockNode
                      key={r.id}
                      node={r}
                      label={labels[r.id]!}
                      warnings={warnings[r.id] ?? []}
                      selected={selection.block === r.id}
                      wireClass={wireClass(r.id)}
                      onSettings={() => onSelectBlock(r.id)}
                      portRow={portRow}
                    />
                  ))}
                </section>
              </Fragment>
            );
          })}
          {blockDrag && cols > 0 && gapZone(cols + 1)}

          <section className="se-col se-col--fixed">
            <div role="group" aria-label="Funded" data-block={FUNDED_ID} className={`se-block se-block--funded${wireClass(FUNDED_ID)}`}>
              <span className="se-block__name">Funded</span>
              <div className="se-slots">
                <button type="button" aria-label="Fewer grants" disabled={scheme.grantSlots <= schemeConfig.editor.minGrantSlots} onClick={() => onGrantSlots(-1)}>
                  −
                </button>
                <span className="se-slots__n">
                  <b>{scheme.grantSlots}</b> {scheme.grantSlots === 1 ? 'grant' : 'grants'}
                </span>
                <button type="button" aria-label="More grants" disabled={scheme.grantSlots >= schemeConfig.editor.maxGrantSlots} onClick={() => onGrantSlots(1)}>
                  +
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
      <div className="se-tools">
        <div role="group" aria-label="Undo and redo" className="se-tools__group">
          <button type="button" aria-label="Undo" title="Undo (Ctrl or Cmd + Z)" disabled={!onUndo} onClick={onUndo}>
            <UndoIcon />
          </button>
          <button type="button" aria-label="Redo" title="Redo (Ctrl or Cmd + Shift + Z)" disabled={!onRedo} onClick={onRedo}>
            <UndoIcon redo />
          </button>
        </div>
        <div role="group" aria-label="Zoom" className="se-tools__group">
          <button type="button" aria-label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={zoomOut}>
            −
          </button>
          <button type="button" className="se-tools__level" aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`} title="Reset to 100%" onClick={reset}>
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={zoomIn}>
            +
          </button>
        </div>
      </div>
    </>
  );
}

function BlockNode(props: {
  node: ReviewerNode;
  label: string;
  warnings: string[];
  selected: boolean;
  wireClass: string;
  onSettings: () => void;
  portRow: (id: string, port: Port, label: string) => React.ReactNode;
}) {
  const { node, label, warnings, selected, wireClass, onSettings, portRow } = props;
  const t = schemeConfig.blocks[node.type];
  return (
    <div
      role="group"
      aria-label={label}
      data-block={node.id}
      className={`se-block${selected ? ' is-selected' : ''}${wireClass}`}
      // Clicking the block itself selects it (keyboard users have the Edit button); its buttons keep their own jobs.
      onClick={(e) => !(e.target as Element).closest('button') && onSettings()}
    >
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
