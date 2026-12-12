import { LineChart } from '../components/charts';
import { NextButton } from '../components/NextButton';
import type { ResultsView } from '../game/views';
import '../styles/story.css';

export function Results({ view, onPlayAgain }: { view: ResultsView; onPlayAgain: () => void }) {
  const won = view.outcome === 'won';
  const found = view.ideas.filter((i) => i.unlocked);
  return (
    <div className="results">
      <header className="results__header">
        <span className="results__brand">Grant Lab</span>
      </header>
      <main className="results__grid">
        <section className="results__left">
          <h1 className="results__headline">{won ? 'You ran the fund for ten years.' : `The foundation closed in year ${view.yearsPlayed}.`}</h1>
          <div className="results__hero">
            <div className="grade-seal">
              <span className="grade-seal__grade">{view.grade}</span>
              <span className="grade-seal__label">Final grade</span>
            </div>
            <div className="results__rankbox">
              <span className="results__rank">{view.rank}</span>
            </div>
          </div>

          <div className="avgs">
            <div className="avgs__head">
              <h2 className="results__h2">Yearly averages</h2>
              <span className="label">Out of 10</span>
            </div>
            <div className="avgs__grid">
              {view.averages.map((a) => (
                <div className="avgs__cell" key={a.label}>
                  <span className="avgs__label">{a.label}</span>
                  <span className="avgs__value">{a.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="results__right">
          <div className="trustchart">
            <h2 className="results__h2">Public trust, year by year</h2>
            <LineChart
              floorLabel="0 = the foundation closes"
              spec={{
                kind: 'line',
                title: 'Public trust, year by year',
                yFormat: 'percent',
                points: view.trustSeries.map((v, i) => ({ x: i, y: v / 100 })),
              }}
            />
          </div>
          <div className="collected">
            <div className="collected__head">
              <h2 className="results__h2">Ideas collected</h2>
              <span className="collected__count">
                {found.length} of {view.ideas.length}
              </span>
            </div>
            <div className="collected__grid">
              {found.map((idea) => (
                <article className="mini-card" key={idea.id}>
                  <h3 className="mini-card__title">{idea.title}</h3>
                  <p className="mini-card__text">{idea.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="results__footer">
        <span className="scene__spacer" />
        <NextButton label="Play again" onClick={onPlayAgain} />
      </footer>
    </div>
  );
}
