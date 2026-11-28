import { IdeaCard } from '../components/IdeaCard';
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
          {view.choiceLetter ? ` · You chose ${view.choiceLetter}` : ''}
        </span>
      </header>
      <main className={`scene__grid scene__grid--outcome${view.idea ? '' : ' scene__grid--solo'}`}>
        <section className="scene__left outcome__main">
          <div className="outcome__top">
            <div className="outcome__titles">
              {view.choiceLetter && <span className="outcome__kicker">{view.choiceLabel}</span>}
              <h1 className="outcome__title">{view.title}</h1>
            </div>
            <div className={`stamp stamp--${view.stamp.tone}`}>
              <span className="stamp__text">{view.stamp.text}</span>
              <span className="stamp__year">Year {view.year}</span>
            </div>
          </div>
          <div className="ledger-box">
            <span className="label">The Daily Ledger · Next morning</span>
            <span className="ledger-box__headline">{view.headline}</span>
          </div>
          <div className="changes">
            {view.changes.map((c, i) => (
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
          <p className="outcome__explain">{view.explanation}</p>
        </section>
        {view.idea && (
          <section className="scene__right outcome__idea">
            <IdeaCard idea={view.idea} total={view.ideasTotal} variant="unlocked" headingLevel={2} />
          </section>
        )}
      </main>
      <footer className="scene__footer">
        <span className="scene__nextup">{view.nextUp}</span>
        <span className="scene__spacer" />
        <NextButton label={view.gameOver ? 'See results' : 'Next'} onClick={onNext} />
      </footer>
    </div>
  );
}
