import { IdeaCard } from '../components/IdeaCard';
import { StatChanges } from '../components/StatChanges';
import { NextButton } from '../components/NextButton';
import type { OutcomeView } from '../game/views';
import '../styles/story.css';

/** The morning after: the new headline on a clipping, facing what the choice was and what it changed. */
export function Outcome({ view, onNext }: { view: OutcomeView; onNext: () => void }) {
  return (
    <div className="scene">
      <header className="scene__bar">
        <span className="scene__tag scene__tag--blue">The next morning</span>
        <span className="scene__year">
          Year {view.year} of {view.totalYears}
        </span>
      </header>
      <main className="scene__grid">
        <section className="scene__left scene__left--center">
          <article className="clipping">
            <div className="clipping__masthead">
              <span className="clipping__paper">The Daily Ledger</span>
            </div>
            <h1 className="clipping__headline">{view.headline}</h1>
          </article>
        </section>
        <section className="scene__right scene__right--center">
          {view.explanation && (
            <div className="ask">
              <h2 className="outcome__choice">{view.choiceLabel}</h2>
              <p className="ask__prompt">{view.explanation}</p>
            </div>
          )}
          <StatChanges changes={view.changes} />
          {view.idea && (
            <div className="outcome__idea">
              <IdeaCard idea={view.idea} total={view.ideasTotal} variant="unlocked" />
            </div>
          )}
        </section>
      </main>
      <footer className="scene__footer">
        <span className="scene__spacer" />
        <NextButton label={view.lastScreen ? 'See results' : 'Next'} onClick={onNext} />
      </footer>
    </div>
  );
}
