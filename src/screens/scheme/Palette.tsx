import { schemeConfig, type ReviewerType } from '../../sim/config';
import type { Drag } from './Board';
import type { LineKind } from '../../sim/types';
import { KIND_LABEL, KIND_ORDER } from './labels';

const LEGEND: Record<LineKind, string> = {
  best: 'top scores',
  lottery: 'random draw',
  everyone: 'no limit',
  tryAgain: 'back to pool',
};

interface Props {
  onAdd: (type: ReviewerType) => void;
  onDragStart: (drag: Drag) => void;
  onDragEnd: () => void;
}

export function Palette({ onAdd, onDragStart, onDragEnd }: Props) {
  const types = Object.entries(schemeConfig.blocks) as [ReviewerType, (typeof schemeConfig.blocks)[ReviewerType]][];
  return (
    <div className="se-palette">
      <h2 className="se-palette__title">Add to scheme</h2>
      <p className="se-palette__note">C cost · S speed · Q quality · D diversity (1–10)</p>
      <div role="group" aria-label="Add to scheme" className="se-palette__list">
        <div className="se-palette__head">
          <span className="label">Reviewer blocks</span>
          <span className="label" aria-hidden="true">
            C S Q D
          </span>
        </div>
        {types.map(([type, t]) => (
          <button
            key={type}
            type="button"
            className="se-palette__btn"
            aria-label={`Add ${t.label}`}
            draggable
            onClick={() => onAdd(type)}
            onDragStart={(e) => {
              e.dataTransfer?.setData('text/plain', type);
              if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
              onDragStart({ what: 'block', type });
            }}
            onDragEnd={onDragEnd}
          >
            <span className="se-palette__name">{t.label}</span>
            <span className="se-palette__stats" aria-hidden="true">
              {t.C} {t.S} {t.Q} {t.D}
            </span>
          </button>
        ))}
      </div>
      <div className="se-legend">
        <span className="label">Line types</span>
        <ul>
          {KIND_ORDER.map((kind) => (
            <li
              key={kind}
              draggable
              title="Drag onto a line to change its type, or onto a port to start one"
              onDragStart={(e) => {
                e.dataTransfer?.setData('text/plain', kind);
                if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
                onDragStart({ what: 'line', kind });
              }}
              onDragEnd={onDragEnd}
            >
              <span className={`se-swatch se-swatch--${kind}`} aria-hidden="true" />
              <span className="se-legend__name">{KIND_LABEL[kind]}</span>
              <span className="se-legend__note">{LEGEND[kind]}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
