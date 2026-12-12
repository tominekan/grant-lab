import { useId } from 'react';
import { schemeConfig, type ReviewerType } from '../../sim/config';
import { FUNDED_ID, type LineKind, type Port, type Scheme } from '../../sim/types';
import { applyEdit, connectTargets, lineHasSize, maxColumn, type EditAction } from '../../game/schemeEditor';
import { usePanelFocus } from './focusTrap';
import { KIND_LABEL, KIND_ORDER, PORT_LABEL, SIZE_LABEL, SIZE_ORDER, blockLabels } from './labels';

type Dispatch = (a: EditAction) => void;

function PanelHead({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return (
    <div className="se-panel__head">
      <div>
        <h2 className="se-panel__title">{title}</h2>
        {sub && <span className="se-panel__sub">{sub}</span>}
      </div>
      <button type="button" className="se-panel__close" aria-label="Close" title="Close" onClick={onClose}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
          <path d="M1 1l10 10M11 1L1 11" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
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
            No valid targets from here. Lines only run to a later column, and each output can only send to a block once.
          </p>
        )}
        <div className="se-targets">
          {targets.map((to) => (
            <button key={to} type="button" aria-label={`Connect to ${labels[to]}`} className="se-target" onClick={() => onPick(to)}>
              {labels[to]}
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
  const tip = schemeConfig.blocks[node.type] as { tooltip?: string };
  const cols = maxColumn(scheme);
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Block settings" className="se-panel se-panel--block">
      <PanelHead title="Block settings" onClose={onClose} />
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
          <label className="label" htmlFor={`${uid}-bar`}>
            Quality bar <b aria-hidden="true">{node.bar.toFixed(2)}</b>
          </label>
          <div className="se-slider">
            <span aria-hidden="true">Low</span>
            <input
              id={`${uid}-bar`}
              type="range"
              aria-label="Quality bar"
              min={0}
              max={1}
              step={0.05}
              value={node.bar}
              aria-valuetext={node.bar.toFixed(2)}
              onChange={(e) => dispatch({ type: 'setBar', id, value: Number(e.target.value) })}
            />
            <span aria-hidden="true">High</span>
          </div>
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
  const sharesOutput = scheme.lines.some((l) => l !== line && l.from === line.from && l.port === line.port);
  const splitsGrants = line.to === FUNDED_ID && scheme.lines.some((l) => l !== line && l.to === FUNDED_ID);
  const valid = (kind: LineKind) => kind === line.kind || applyEdit(scheme, { type: 'setLineKind', lineId: id, kind }).ok;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Line settings" className="se-panel">
      <PanelHead title="Line settings" onClose={onClose} />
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
        {lineHasSize(line) && (
          <fieldset className="se-field se-sizes">
            <legend className="label">How many</legend>
            <div className="se-sizes__row">
              {SIZE_ORDER.map((size) => (
                <label key={size} className="se-sizes__option">
                  <input
                    type="radio"
                    name={`${uid}-size`}
                    checked={line.size === size}
                    onChange={() => dispatch({ type: 'setLineSize', lineId: id, size })}
                  />
                  <span>{SIZE_LABEL[size]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {sharesOutput && (
          <p className="se-panel__tip se-panel__tip--warn">
            Each proposal can only follow one line. Best picks first, then Lottery, then Everyone.
          </p>
        )}
        {splitsGrants && (
          <p className="se-panel__tip se-panel__tip--warn">Lines into Funded split the grants evenly.</p>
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
