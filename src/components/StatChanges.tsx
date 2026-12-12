import type { StatChange } from '../game/views';
import '../styles/story.css';

/** Before → after rows, used on the review and outcome screens. */
export function StatChanges({ changes }: { changes: StatChange[] }) {
  return (
    <div className="changes">
      {changes.map((c, i) => (
        <div className="changes__row" key={`${i}-${c.label}`}>
          <span className="changes__label">{c.label}</span>
          <span className="changes__detail">
            <span>{c.detail}</span>
            {c.note && <span className="changes__note"> · {c.note}</span>}
          </span>
          <span className={`changes__delta changes__delta--${c.tone}`}>{c.delta}</span>
        </div>
      ))}
    </div>
  );
}
