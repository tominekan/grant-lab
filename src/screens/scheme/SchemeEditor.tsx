import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BackButton } from '../../components/BackButton';
import { formatMoney } from '../../components/format';
import { applyEdit, blockWarnings, connectTargets, maxColumn, type EditAction } from '../../game/schemeEditor';
import { forecast, type ForecastResult } from '../../sim/forecast';
import { makeRng } from '../../sim/rng';
import { schemeConfig } from '../../sim/config';
import { POOL_ID, type Port, type Scheme } from '../../sim/types';
import { validateScheme } from '../../sim/validate';
import { playYear, type WorldState } from '../../sim/world';
import { Board, type Drag, type Selection } from './Board';
import { DiscardDialog } from './DiscardDialog';
import { ForecastDialog } from './ForecastDialog';
import { Palette } from './Palette';
import { BlockSettings, ConnectPanel, LineSettings } from './Panels';
import '../../styles/scheme.css';

interface Props {
  scheme: Scheme;
  world: WorldState;
  budget: number;
  year: number;
  onSave: (scheme: Scheme) => void;
  onBack: () => void;
}

type Ok = Extract<ForecastResult, { ok: true }>;

/** One cheap simulated year (fixed seed) so the header bar can follow edits. */
function estimateCost(world: WorldState, scheme: Scheme, budget: number): number | null {
  if (!validateScheme(scheme).ok) return null;
  try {
    return playYear(world, scheme, makeRng(schemeConfig.forecast.baseSeed), budget).result.cost;
  } catch {
    return null;
  }
}

/** True while the user is typing text, where Backspace must keep its usual meaning. */
function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable || t.tagName === 'TEXTAREA') return true;
  return t instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(t.type);
}

export function SchemeEditor({ scheme, world, budget, year, onSave, onBack }: Props) {
  const [draft, setDraft] = useState<Scheme>(scheme);
  const [selection, setSelection] = useState<Selection>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [result, setResult] = useState<Ok | null>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const [dragging, setDragging] = useState<Drag | null>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

  const deferred = useDeferredValue(draft);
  const cost = useMemo(() => estimateCost(world, deferred, budget), [world, deferred, budget]);
  const warnings = useMemo(() => blockWarnings(draft), [draft]);

  // Selections that point at something that no longer exists are dropped at render time.
  const sel: Selection = {
    block: draft.reviewers.some((r) => r.id === selection.block) ? selection.block : undefined,
    line: draft.lines.some((l) => l.id === selection.line) ? selection.line : undefined,
    connect:
      selection.connect &&
      (selection.connect.from === POOL_ID || draft.reviewers.some((r) => r.id === selection.connect!.from))
        ? selection.connect
        : undefined,
  };
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(scheme), [draft, scheme]);

  const dispatch = (action: EditAction) => {
    const res = applyEdit(draft, action);
    if (!res.ok) {
      setMessages([res.error]);
      return;
    }
    setDraft(res.scheme);
    setMessages([]);
    switch (action.type) {
      case 'removeReviewer':
      case 'disconnect':
        setSelection({});
        break;
      case 'addReviewer':
        setSelection({ block: res.id });
        break;
      case 'connect':
        setSelection({ line: res.id });
        break;
      case 'setLineKind':
        setSelection({ line: action.lineId });
        break;
    }
  };

  // Backspace / Delete removes the selected block or line, wherever focus is.
  const toDelete: EditAction | null = result || askDiscard
    ? null
    : sel.line
      ? { type: 'disconnect', lineId: sel.line }
      : sel.block
        ? { type: 'removeReviewer', id: sel.block }
        : null;
  useEffect(() => {
    if (!toDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Backspace' && e.key !== 'Delete') || e.defaultPrevented || isTyping(e.target)) return;
      e.preventDefault();
      dispatch(toDelete);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const save = () => {
    const f = forecast(world, scheme, draft, budget);
    if (!f.ok) {
      setMessages(f.errors);
      return;
    }
    setMessages([]);
    setResult(f);
  };
  const closeForecast = () => {
    setResult(null);
    queueMicrotask(() => saveRef.current?.focus());
  };

  const back = () => (dirty ? setAskDiscard(true) : onBack());
  const closeDiscard = () => {
    setAskDiscard(false);
  };

  const pct = cost === null ? 0 : Math.min(100, Math.round((cost / Math.max(1, budget)) * 100));
  const over = cost !== null && cost > budget;
  const connect = sel.connect;
  const panel = connect ? 'connect' : sel.line ? 'line' : sel.block ? 'block' : null;

  return (
    <div
      className="se-root"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented && (sel.block || sel.line || sel.connect)) setSelection({});
      }}
    >
      <header className="se-header">
        <BackButton onClick={back} />
        <h1 className="se-header__title">Edit Scheme</h1>
        <span className="se-header__sub">Year {year} · changes take effect next scenario</span>
        <div className="se-cost">
          <div className="se-cost__row">
            <span className="label">Yearly cost</span>
            <span className={`se-cost__num${over ? ' is-over' : ''}`}>
              {cost === null ? '—' : formatMoney(cost)} <span>of {formatMoney(budget)}</span>
            </span>
          </div>
          <div
            className="se-cost__bar"
            role="meter"
            aria-label="Yearly cost against budget"
            aria-valuemin={0}
            aria-valuemax={budget}
            aria-valuenow={cost ?? 0}
          >
            <div className={over ? 'is-over' : undefined} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </header>

      <div className="se-body">
        <Palette
          onAdd={(reviewerType) => dispatch({ type: 'addReviewer', reviewerType, column: maxColumn(draft) + 1 })}
          onDragStart={setDragging}
          onDragEnd={() => setDragging(null)}
        />
        <main className="se-main">
          <div className={`se-canvas${panel ? ' has-panel' : ''}`}>
            <Board
              scheme={draft}
              dragging={dragging}
              onDropBlock={(column, insert) => {
                if (dragging?.what === 'block') dispatch({ type: 'addReviewer', reviewerType: dragging.type, column, insertColumn: insert });
                setDragging(null);
              }}
              onRetypeLine={(lineId) => {
                if (dragging?.what === 'line') dispatch({ type: 'setLineKind', lineId, kind: dragging.kind });
                setDragging(null);
              }}
              onStartLine={(from, port) => {
                if (dragging?.what === 'line') {
                  const { kind } = dragging;
                  const targets = connectTargets(draft, from, port, kind);
                  if (targets.length === 1) dispatch({ type: 'connect', from, port, to: targets[0]!, kind });
                  else setSelection({ connect: { from, port, kind } });
                }
                setDragging(null);
              }}
              warnings={warnings}
              selection={sel}
              onSelectBlock={(id) => setSelection({ block: id })}
              onSelectLine={(id) => setSelection({ line: id })}
              onConnect={(from: string, port: Port) =>
                setSelection(connect?.from === from && connect.port === port ? {} : { connect: { from, port } })
              }
              onWire={(from, port, to) => dispatch({ type: 'connect', from, port, to })}
              onGrantSlots={(d) => dispatch({ type: 'setGrantSlots', n: draft.grantSlots + d })}
            />
            {panel && (
              <div className="se-panel-strip">
                {panel === 'connect' && connect && (
                  <ConnectPanel
                    key={`${connect.from}:${connect.port}:${connect.kind ?? ''}`}
                    scheme={draft}
                    from={connect.from}
                    port={connect.port}
                    kind={connect.kind}
                    onClose={() => setSelection({})}
                    onPick={(to) => dispatch({ type: 'connect', from: connect.from, port: connect.port, to, kind: connect.kind })}
                  />
                )}
                {panel === 'line' && sel.line && (
                  <LineSettings key={sel.line} scheme={draft} id={sel.line} dispatch={dispatch} onClose={() => setSelection({})} />
                )}
                {panel === 'block' && sel.block && (
                  <BlockSettings key={sel.block} scheme={draft} id={sel.block} dispatch={dispatch} onClose={() => setSelection({})} />
                )}
              </div>
            )}
          </div>

          {messages.length > 0 && (
            <div role="alert" className="se-alert">
              {messages.length === 1 ? (
                messages[0]
              ) : (
                <ul>
                  {messages.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <footer className="se-footer">
            <p className="se-footer__hint">
              Drag a block from the left into a column, or between columns for a new one. Drag from a port to a block to connect them, or click a port and pick from the list. Lines run left to right; only{' '}
              <span className="se-footer__navy">Try again next year</span> goes back.
            </p>
            <button type="button" ref={saveRef} className="se-save" onClick={save}>
              <span>Save scheme</span>
              <svg aria-hidden="true" width="16" height="14" viewBox="0 0 16 14">
                <path d="M1 7.5l4.5 4.5L15 2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
          </footer>
        </main>
      </div>

      {askDiscard && <DiscardDialog onKeep={closeDiscard} onDiscard={onBack} />}

      {result && (
        <ForecastDialog
          result={result}
          budget={budget}
          onKeep={closeForecast}
          onConfirm={() => {
            setResult(null);
            onSave(draft);
          }}
        />
      )}
    </div>
  );
}
