import { useEffect, useState } from 'react';
import { FlowDiagram } from '../components/FlowDiagram';
import { flowDuration } from '../components/flowTiming';
import { NextButton } from '../components/NextButton';
import type { ReviewedProposalView, YearReviewView } from '../game/views';
import '../styles/story.css';
import '../styles/review.css';

const prefersStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function ProposalList({ items }: { items: ReviewedProposalView[] }) {
  return (
    <ul className="proposals">
      {items.map((p) => (
        <li key={p.id} className="proposals__row">
          <span className="proposals__title">{p.title}</span>
          <span className={`proposals__worth proposals__worth--${p.worth.toLowerCase()}`}>{p.worth}</span>
          <span className="proposals__origin">
            {p.origin}
            {p.reason && <b> · {p.reason}</b>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The year's proposals run through the scheme, then every one's true worth is revealed. */
export function YearReview({ view, onNext }: { view: YearReviewView; onNext: () => void }) {
  const [done, setDone] = useState(prefersStill);
  const duration = flowDuration(view.scheme);
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setDone(true), duration);
    return () => clearTimeout(t);
  }, [done, duration]);

  return (
    <div className="scene">
      <header className="scene__bar">
        <span className="scene__tag scene__tag--blue">Your scheme at work</span>
        <span className="scene__year">
          Year {view.year} of {view.totalYears}
        </span>
      </header>
      <main className="review">
        <FlowDiagram
          scheme={view.scheme}
          flow={view.flow}
          reviewedBy={view.reviewedBy}
          applied={view.applied}
          funded={view.funded.length}
          playing={!done}
        />
        <div aria-live="polite">
          {done && (
            <div className="review__reveal">
              <h1 className="review__title">{view.title}</h1>
              <p className="review__lesson">{view.lesson}</p>
              <dl className="review__stats">
                {[view.quality, view.diversity].map((s) => (
                  <div key={s.label}>
                    <dt>{s.label}</dt>
                    <dd>
                      {s.detail}
                      {s.delta !== 'new' && <span className={`review__delta changes__delta--${s.tone}`}> {s.delta}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="review__lists">
                <section>
                  <h2 className="review__heading">You funded</h2>
                  {view.funded.length ? <ProposalList items={view.funded} /> : <p>Nobody. No proposal reached Funded.</p>}
                </section>
                <section>
                  <h2 className="review__heading">The ones that got away</h2>
                  {view.missed.length ? <ProposalList items={view.missed} /> : <p>None of the excellent ones.</p>}
                  {view.moreMissed > 0 && <p className="review__more">And {view.moreMissed} more excellent {view.moreMissed === 1 ? 'proposal' : 'proposals'}.</p>}
                  <p className="review__aside">
                    Real foundations never get to see this page. They only know the scores, not what each proposal was worth.
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>
      </main>
      <footer className="scene__footer">
        <span className="scene__nextup">{done ? view.nextUp : `${view.applied} applications are going through your scheme.`}</span>
        <span className="scene__spacer" />
        <NextButton label={!done ? 'Skip' : view.lastYear ? 'See results' : 'Next'} onClick={done ? onNext : () => setDone(true)} />
      </footer>
    </div>
  );
}
