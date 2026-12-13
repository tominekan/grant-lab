import { BarChart, LineChart } from '../components/charts';
import { formatMoney } from '../components/format';
import type { ScenarioView } from '../game/views';
import '../styles/story.css';

export function Scenario({ view, onChoose }: { view: ScenarioView; onChoose: (choice: 0 | 1) => void }) {
  return (
    <div className="scene">
      <header className="scene__bar">
        <span className="scene__tag scene__tag--orange">In the news</span>
        <span className="scene__year">
          Year {view.year} of {view.totalYears}
        </span>
        <span className="scene__spacer" />
        <span className="scene__stat">
          Public trust <b>{view.publicTrust}</b>
        </span>
        <span className="scene__stat">
          Budget <b>{formatMoney(view.budget)}</b>
        </span>
      </header>
      <main className="scene__grid">
        <section className="scene__left scene__left--center">
          <article className="clipping">
            <div className="clipping__masthead">
              <span className="clipping__paper">The Daily Ledger</span>
            </div>
            <h1 className="clipping__headline">{view.headline}</h1>
            <p className="clipping__dek">{view.dek}</p>
            {view.chart && (
              <div className="clipping__chart">
                {view.chart.kind === 'bars' ? <BarChart spec={view.chart} /> : <LineChart spec={view.chart} />}
              </div>
            )}
          </article>
        </section>
        <section className="scene__right scene__right--center">
          <div className="ask">
            <h2 className="ask__title">What do you do?</h2>
            <p className="ask__prompt">{view.prompt}</p>
          </div>
          {view.choices.map((c, i) => (
            <button
              key={c.letter}
              type="button"
              className="choice"
              disabled={c.disabled}
              onClick={() => onChoose(i === 0 ? 0 : 1)}
            >
              <span className="choice__letter">{c.letter}</span>
              <span className="choice__text">
                <span className="choice__label">{c.label}</span>
                <span className="choice__desc">{c.description}</span>
                {c.keep && <span className="choice__keep">{c.keep}</span>}
                {c.warnings?.map((w) => (
                  <span key={w} className="choice__warning">
                    {w}
                  </span>
                ))}
                {c.disabled && c.disabledReason && <span className="choice__reason">{c.disabledReason}</span>}
              </span>
              <span className="choice__costs">
                {c.costs.map((cost) => (
                  <span key={cost} className="choice__cost">
                    {cost}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </section>
      </main>
    </div>
  );
}
