import { IdeaCard } from '../components/IdeaCard';
import { StatChanges } from '../components/StatChanges';
import { NextButton } from '../components/NextButton';
import type { OutcomeView } from '../game/views';
import '../styles/story.css';

export function Outcome({ view, onNext }: { view: OutcomeView; onNext: () => void }) {
  return (
    <div className="scene">
      <header className="scene__bar">
        <span className="scene__tag scene__tag--blue">Outcome</span>
        <span className="scene__year">
          Year {view.year} of {view.totalYears}
        </span>
      </header>
      <main className={`scene__grid scene__grid--outcome${view.idea ? '' : ' scene__grid--solo'}`}>
        <section className="scene__left outcome__main">
          <div className="outcome__top">
            <div className="outcome__titles">
              <span className="outcome__kicker">{view.choiceLabel}</span>
              <h1 className="outcome__title">{view.headline}</h1>
            </div>
            <div className={`stamp stamp--${view.stamp.tone}`}>
              <span className="stamp__text">{view.stamp.text}</span>
            </div>
          </div>
          <StatChanges changes={view.changes} />
          <p className="outcome__explain">{view.explanation}</p>
        </section>
        {view.idea && (
          <section className="scene__right outcome__idea">
            <IdeaCard idea={view.idea} total={view.ideasTotal} variant="unlocked" />
          </section>
        )}
      </main>
      <footer className="scene__footer">
        <span className="scene__spacer" />
        <NextButton label={view.lastScreen ? 'See results' : 'Next'} onClick={onNext} />
      </footer>
    </div>
  );
}
