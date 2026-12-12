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
          {c.bar && (
            <span className="changes__bar" aria-hidden="true">
              <span style={{ width: `${Math.min(c.bar.before, c.bar.after)}%` }} />
              <span className={`changes__moved changes__moved--${c.tone}`} style={{ width: `${Math.abs(c.bar.after - c.bar.before)}%` }} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
