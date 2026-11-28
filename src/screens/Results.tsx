import { LineChart } from '../components/charts';
import { NextButton } from '../components/NextButton';
import type { ResultsView } from '../game/views';
import '../styles/story.css';

export function Results({ view, onPlayAgain }: { view: ResultsView; onPlayAgain: () => void }) {
  const won = view.outcome === 'won';
  const found = view.ideas.filter((i) => i.unlocked).length;
  return (
    <div className="results">
      <header className="results__header">
        <span className="results__brand">Grant Lab</span>
        <span className="label">
          {won
            ? `Game complete · ${view.yearsPlayed} of ${view.totalYears} years`
            : `Game over · year ${view.yearsPlayed} of ${view.totalYears}`}
        </span>
        <span className="scene__spacer" />
        <span className="results__chip">Mission · {view.mission.title}</span>
      </header>
      <main className="results__grid">
        <section className="results__left">
          <h1 className="results__headline">{won ? 'You ran the fund for ten years.' : 'The foundation has closed.'}</h1>
          <div className="results__hero">
            <div className="grade-seal">
              <span className="grade-seal__grade">{view.grade}</span>
              <span className="grade-seal__label">Final grade</span>
            </div>
            <div className="results__rankbox">
              <span className="results__kicker">Rank unlocked</span>
              <span className="results__rank">{view.rank}</span>
              <p className="results__blurb">
                {won
                  ? 'You finished the decade with the public still listening. Here is how your choices added up.'
                  : `Public trust reached zero in year ${view.yearsPlayed}, and the foundation closed its doors. Here is how far you got.`}
              </p>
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
              <div className="avgs__cell">
                <span className="avgs__label">Grants funded</span>
                <span className="avgs__value">{view.grantsFunded}</span>
              </div>
            </div>
          </div>

          <div className="missions">
            <div className="avgs__head">
              <h2 className="results__h2">Same system, other missions</h2>
              <span className="label">Grade</span>
            </div>
            <ul className="missions__list">
              <li className="missions__row missions__row--yours">
                <span>
                  {view.mission.title} <span className="missions__yours">· yours</span>
                </span>
                <span className="missions__grade">{view.grade}</span>
              </li>
              {view.otherMissions.map((o) => (
                <li className="missions__row" key={o.mission.id}>
                  <span>{o.mission.title}</span>
                  <span className="missions__grade">{o.grade}</span>
                </li>
              ))}
            </ul>
            <p className="missions__note">Same design, four grades. What counts as “good” depends on what you value.</p>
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
                {found} of {view.ideas.length}
              </span>
            </div>
            <div className="collected__grid">
              {view.ideas.map((idea) =>
                idea.unlocked ? (
                  <article className="mini-card" key={idea.id}>
                    <span className="mini-card__no">No. {idea.number}</span>
                    <h3 className="mini-card__title">{idea.title}</h3>
                    <p className="mini-card__text">{idea.text}</p>
                  </article>
                ) : (
                  <article className="mini-card mini-card--locked" key={idea.id} aria-label={`Idea ${idea.number}, not found yet`}>
                    <span className="mini-card__no">No. {idea.number}</span>
                    <span className="mini-card__locked">Not found yet</span>
                  </article>
                ),
              )}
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
