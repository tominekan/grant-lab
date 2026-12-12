import { useEffect, useState } from 'react';
import { ELITE, ELSEWHERE, SchoolDot } from '../components/SchoolDot';
import { FlowDiagram } from '../components/FlowDiagram';
import { flowDuration } from '../components/flowTiming';
import { StatChanges } from '../components/StatChanges';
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
          <SchoolDot elite={p.elite} />
          <span className="proposals__title">
            {p.title}
            <span className="sr-only">, {p.elite ? ELITE : ELSEWHERE}</span>
          </span>
          <span className={`proposals__worth proposals__worth--${p.worth.toLowerCase()}`}>{p.worth}</span>
          {(p.bold || p.reason) && (
            <span className="proposals__note">
              {p.bold && 'Bold idea'}
              {p.bold && p.reason && ' · '}
              {p.reason && <b>{p.reason}</b>}
            </span>
          )}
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
        <span className="scene__tag scene__tag--blue">Reviews</span>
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
              <StatChanges changes={view.stats} />
              <div className="review__lists">
                <section>
                  <h2 className="review__heading">You funded</h2>
                  {view.funded.length ? <ProposalList items={view.funded} /> : <p>Nobody. No proposal reached Funded.</p>}
                </section>
                <section>
                  <h2 className="review__heading">Excellent ones you missed</h2>
                  {view.missed.length ? <ProposalList items={view.missed} /> : <p>None this year.</p>}
                  {view.moreMissed > 0 && <p className="review__more">And {view.moreMissed} more excellent {view.moreMissed === 1 ? 'proposal' : 'proposals'}.</p>}
                </section>
              </div>
            </div>
          )}
        </div>
      </main>
      <footer className="scene__footer">
        <span className="scene__spacer" />
        <NextButton label={!done ? 'Skip' : view.gameOver ? 'See results' : 'Next'} onClick={done ? onNext : () => setDone(true)} />
      </footer>
    </div>
  );
}
