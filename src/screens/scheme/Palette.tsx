import { schemeConfig, type ReviewerType } from '../../sim/config';
import { KIND_LABEL } from './labels';

const LEGEND: { kind: keyof typeof KIND_LABEL; note: string }[] = [
  { kind: 'top', note: 'best k' },
  { kind: 'random', note: 'any k' },
  { kind: 'lottery', note: 'from accepted' },
  { kind: 'passAll', note: 'everything' },
  { kind: 'secondChance', note: 'from Rejected' },
  { kind: 'resubmit', note: 'back to pool' },
];

interface Props {
  maxColumn: number;
  column: number;
  onColumn: (c: number) => void;
  onAdd: (type: ReviewerType) => void;
  onDragStart: (type: ReviewerType) => void;
  onDragEnd: () => void;
}

export function Palette({ maxColumn, column, onColumn, onAdd, onDragStart, onDragEnd }: Props) {
  const types = Object.entries(schemeConfig.blocks) as [ReviewerType, (typeof schemeConfig.blocks)[ReviewerType]][];
  const target = column > maxColumn ? 0 : column;
  return (
    <div className="se-palette">
      <h2 className="se-palette__title">Add to scheme</h2>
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
              onDragStart(type);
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
      <label className="se-palette__where">
        <span className="label">Place in</span>
        <select value={target} onChange={(e) => onColumn(Number(e.target.value))}>
          <option value={0}>New column at right</option>
          {Array.from({ length: maxColumn }, (_, i) => (
            <option key={i} value={i + 1}>
              Column {i + 1}
            </option>
          ))}
        </select>
      </label>
      <p className="se-palette__note">C cost · S speed · Q quality · D diversity (1–10)</p>
      <div className="se-legend">
        <span className="label">Line types</span>
        <ul>
          {LEGEND.map((l) => (
            <li key={l.kind}>
              <span className={`se-swatch se-swatch--${l.kind}`} aria-hidden="true" />
              <span className="se-legend__name">{KIND_LABEL[l.kind]}</span>
              <span className="se-legend__note">{l.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
