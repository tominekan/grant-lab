import type { ReviewerTypeView } from '../game/views';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

const STATS: { key: 'C' | 'S' | 'Q' | 'D'; name: string }[] = [
  { key: 'C', name: 'Cost' },
  { key: 'S', name: 'Speed' },
  { key: 'Q', name: 'Quality' },
  { key: 'D', name: 'Diversity' },
];

export function Reviewers({
  types,
  onBack,
  onEditScheme,
}: {
  types: ReviewerTypeView[];
  onBack: () => void;
  onEditScheme: () => void;
}) {
  return (
    <div className="screen">
      <SubHeader title="Reviewers" aside="Five kinds of block" onBack={onBack} />
      <main className="screen__main">
        <p className="howto-intro">
          Every reviewer block is scored from 1 to 10 on four things. Cost is what it charges per proposal, speed is how
          fast it works, quality is how accurately it judges, and diversity is how fairly it treats unusual ideas and
          outsiders.
        </p>
        <ul className="rev-grid">
          {types.map((t) => (
            <li key={t.type} className="rev-card">
              <h2 className="rev-card__title">{t.label}</h2>
              <dl className="rev-stats">
                {STATS.map((s) => (
                  <div key={s.key} className="rev-stat">
                    <dt>
                      <abbr title={s.name}>{s.key}</abbr> <span className="rev-stat__name">{s.name}</span>
                    </dt>
                    <dd>
                      <span className="rev-stat__bar" role="img" aria-label={`${t[s.key]} out of 10`}>
                        <span style={{ width: `${t[s.key] * 10}%` }} />
                      </span>
                      <span className="rev-stat__val">{t[s.key]}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              {t.tooltip && <p className="rev-card__tip">{t.tooltip}</p>}
              <p className="rev-card__count">{t.inScheme} in your scheme</p>
            </li>
          ))}
        </ul>
      </main>
      <footer className="sub-foot">
        <button type="button" className="btn btn--solid" onClick={onEditScheme}>
          Edit Scheme
        </button>
      </footer>
    </div>
  );
}
