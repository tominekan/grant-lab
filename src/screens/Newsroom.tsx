import type { NewsItem } from '../game/views';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

const TONE_LABEL = { good: 'Good press', bad: 'Bad press', neutral: 'Mixed' } as const;

export function Newsroom({ items, onBack }: { items: NewsItem[]; onBack: () => void }) {
  const sorted = [...items].sort((a, b) => b.year - a.year);
  return (
    <div className="screen">
      <SubHeader title="Newsroom" aside="The Daily Ledger" onBack={onBack} />
      <main className="screen__main">
        <p className="howto-intro">What the press has said about your foundation so far.</p>
        {sorted.length === 0 ? (
          <p className="news-empty">No headlines yet. The Daily Ledger is quiet until your first year is over.</p>
        ) : (
          <ol className="news-list">
            {sorted.map((item, i) => (
              <li key={`${item.year}-${i}`} className={`news-item news-item--${item.tone}`}>
                <span className="label">Year {item.year}</span>
                <span className="news-item__headline">{item.headline}</span>
                <span className="news-item__tone">{TONE_LABEL[item.tone]}</span>
              </li>
            ))}
          </ol>
        )}
      </main>
    </div>
  );
}
