import { useId } from 'react';
import { schemeConfig, type ReviewerType } from '../../sim/config';
import type { LineKind, Port, Scheme } from '../../sim/types';
import { applyEdit, connectTargets, maxColumn, type EditAction } from '../../game/schemeEditor';
import { usePanelFocus } from './focusTrap';
import { KIND_LABEL, KIND_ORDER, PORT_LABEL, blockLabels, lineHasK, lineName } from './labels';

type Dispatch = (a: EditAction) => void;

function PanelHead({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return (
    <div className="se-panel__head">
      <div>
        <h2 className="se-panel__title">{title}</h2>
        {sub && <span className="se-panel__sub">{sub}</span>}
      </div>
      <button type="button" className="se-panel__close" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

export function ConnectPanel(props: {
  scheme: Scheme;
  from: string;
  port: Port;
  /** Only offer targets a line of this type can reach. */
  kind?: LineKind;
  onPick: (to: string) => void;
  onClose: () => void;
}) {
  const { scheme, from, port, kind, onPick, onClose } = props;
  const labels = blockLabels(scheme);
  const targets = connectTargets(scheme, from, port, kind);
  const title = `${labels[from] ?? from}${port === 'out' ? '' : ` · ${PORT_LABEL[port]}`}${kind ? ` · ${KIND_LABEL[kind]}` : ''}`;
  const ref = usePanelFocus<HTMLDivElement>();
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={`Connect panel for ${title}`} className="se-panel se-panel--connect">
      <PanelHead title="Connect from" sub={title} onClose={onClose} />
      <div className="se-panel__body">
        <span className="label">Send to</span>
        {targets.length === 0 && (
          <p className="se-panel__empty" role="status">
            No valid targets from here. Lines only run to a later column, and each port can only send to a block once.
          </p>
        )}
        <div className="se-targets">
          {targets.map((to) => (
            <button key={to} type="button" aria-label={`Connect to ${labels[to]}`} className="se-target" onClick={() => onPick(to)}>
              {labels[to]}
              {to === 'pool' && <span className="se-target__note"> · next year</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BlockSettings(props: { scheme: Scheme; id: string; dispatch: Dispatch; onClose: () => void }) {
  const { scheme, id, dispatch, onClose } = props;
  const uid = useId();
  const ref = usePanelFocus<HTMLDivElement>();
  const node = scheme.reviewers.find((r) => r.id === id);
  if (!node) return null;
  const label = blockLabels(scheme)[id]!;
  const tip = schemeConfig.blocks[node.type] as { tooltip?: string };
  const cols = maxColumn(scheme);
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Block settings" className="se-panel">
      <PanelHead title="Block settings" sub={label} onClose={onClose} />
      <div className="se-panel__body se-panel__grid">
        <div className="se-field">
          <label className="label" htmlFor={`${uid}-type`}>Block type</label>
          <select
            id={`${uid}-type`}
            value={node.type}
            onChange={(e) => dispatch({ type: 'setReviewerType', id, reviewerType: e.target.value as ReviewerType })}
          >
            {(Object.entries(schemeConfig.blocks) as [ReviewerType, { label: string }][]).map(([t, b]) => (
              <option key={t} value={t}>
                {b.label}
              </option>
            ))}
          </select>
        </div>
        <div className="se-field">
          <label className="label" htmlFor={`${uid}-col`}>Column</label>
          <select
            id={`${uid}-col`}
            value={node.column}
            onChange={(e) => dispatch({ type: 'moveReviewer', id, column: Number(e.target.value) })}
          >
            {Array.from({ length: cols + 1 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1 > cols ? `New column ${i + 1}` : `Column ${i + 1}`}
              </option>
            ))}
          </select>
        </div>
        <div className="se-field se-field--slider">
          <label className="label" htmlFor={`${uid}-acc`}>
            Accept cut-off <b aria-hidden="true">{node.acceptCut.toFixed(2)}</b>
          </label>
          <input
            id={`${uid}-acc`}
            type="range"
            aria-label="Accept cut-off"
            min={0}
            max={1}
            step={0.05}
            value={node.acceptCut}
            aria-valuetext={node.acceptCut.toFixed(2)}
            onChange={(e) => dispatch({ type: 'setAcceptCut', id, value: Number(e.target.value) })}
          />
        </div>
        <div className="se-field se-field--slider">
          <label className="label" htmlFor={`${uid}-rej`}>
            Reject cut-off <b aria-hidden="true">{node.rejectCut.toFixed(2)}</b>
          </label>
          <input
            id={`${uid}-rej`}
            type="range"
            aria-label="Reject cut-off"
            min={0}
            max={1}
            step={0.05}
            value={node.rejectCut}
            aria-valuetext={node.rejectCut.toFixed(2)}
            onChange={(e) => dispatch({ type: 'setRejectCut', id, value: Number(e.target.value) })}
          />
        </div>
        {tip.tooltip && <p className="se-panel__tip">{tip.tooltip}</p>}
        <div className="se-panel__actions">
          <button type="button" className="se-btn se-btn--danger" aria-keyshortcuts="Backspace Delete" title="Shortcut: Backspace or Delete" onClick={() => dispatch({ type: 'removeReviewer', id })}>
            Remove block
          </button>
        </div>
      </div>
    </div>
  );
}

export function LineSettings(props: { scheme: Scheme; id: string; dispatch: Dispatch; onClose: () => void }) {
  const { scheme, id, dispatch, onClose } = props;
  const uid = useId();
  const ref = usePanelFocus<HTMLDivElement>();
  const line = scheme.lines.find((l) => l.id === id);
  if (!line) return null;
  const group = scheme.lines.filter((l) => l.from === line.from && l.port === line.port);
  const valid = (kind: LineKind) => kind === line.kind || applyEdit(scheme, { type: 'setLineKind', lineId: id, kind }).ok;
  const hasK = lineHasK(line);
  const { kMin, kMax } = schemeConfig.editor;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Line settings" className="se-panel">
      <PanelHead title="Line settings" sub={lineName(scheme, line).replace(/^Line: /, '')} onClose={onClose} />
      <div className="se-panel__body se-panel__grid">
        <div className="se-field">
          <label className="label" htmlFor={`${uid}-kind`}>Line type</label>
          <select
            id={`${uid}-kind`}
            value={line.kind}
            onChange={(e) => dispatch({ type: 'setLineKind', lineId: id, kind: e.target.value as LineKind })}
          >
            {KIND_ORDER.map((k) => (
              <option key={k} value={k} disabled={!valid(k)}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        {line.kind === 'resubmit' && (
          <div className="se-field">
            <label className="label" htmlFor={`${uid}-take`}>Resubmit takes</label>
            <select
              id={`${uid}-take`}
              value={line.take ?? 'all'}
              onChange={(e) => dispatch({ type: 'setResubmitTake', lineId: id, take: e.target.value as 'all' | 'random' })}
            >
              <option value="all">Everything at this port</option>
              <option value="random">A random k</option>
            </select>
          </div>
        )}
        {hasK && (
        <div className="se-field">
          <label className="label" htmlFor={`${uid}-k`}>
            k
          </label>
          <div className="se-stepper">
            <button type="button" aria-label="Decrease k" disabled={line.k <= kMin} onClick={() => dispatch({ type: 'stepLineK', lineId: id, steps: -1 })}>
              −
            </button>
            <input
              id={`${uid}-k`}
              type="number"
              inputMode="numeric"
              min={kMin}
              max={kMax}
              value={line.k}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (e.target.value !== '' && Number.isFinite(n)) dispatch({ type: 'setLineK', lineId: id, k: n });
              }}
            />
            <button type="button" aria-label="Increase k" disabled={line.k >= kMax} onClick={() => dispatch({ type: 'stepLineK', lineId: id, steps: 1 })}>
              +
            </button>
          </div>
        </div>
        )}
        {group.length > 1 && (
          <div className="se-field">
            <label className="label" htmlFor={`${uid}-order`}>Claim order</label>
            <input
              id={`${uid}-order`}
              type="number"
              min={1}
              max={group.length}
              value={line.order}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && e.target.value !== '') dispatch({ type: 'setLineOrder', lineId: id, order: n });
              }}
            />
          </div>
        )}
        <div className="se-panel__actions">
          <button type="button" className="se-btn se-btn--danger" aria-keyshortcuts="Backspace Delete" title="Shortcut: Backspace or Delete" onClick={() => dispatch({ type: 'disconnect', lineId: id })}>
            Delete line
          </button>
        </div>
      </div>
    </div>
  );
}
