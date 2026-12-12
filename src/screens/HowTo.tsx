import { NextButton } from '../components/NextButton';
import { formatMoney } from '../components/format';
import { schemeConfig } from '../sim/config';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

function SchemeArt() {
  return (
    <span className="art art--scheme" aria-hidden="true">
      <span className="art__box" style={{ width: 80 }} />
      <span className="art__line" />
      <i>Best</i>
      <span className="art__line" />
      <span className="art__box art__box--hot" style={{ width: 96 }} />
      <span className="art__line art__line--dashed" />
      <span className="art__end" />
    </span>
  );
}

function ScenarioArt() {
  return (
    <span className="art" aria-hidden="true">
      <span className="art__card">
        <span className="art__card-bar">SCENARIO</span>
        <span className="art__card-body">
          <span className="art__strip" style={{ width: '85%' }} />
          <span className="art__strip" style={{ width: '60%' }} />
          <span className="art__strip art__strip--navy" />
          <span className="art__strip art__strip--outline" />
        </span>
      </span>
    </span>
  );
}

function TrustArt() {
  return (
    <span className="art art--trust" aria-hidden="true">
      <span className="art__trust-row">
        <span className="label">Public trust</span>
        <span className="art__trust-num">72</span>
      </span>
      <span className="bar">
        <span className="bar__fill" style={{ width: '72%', display: 'block' }} />
      </span>
      <span className="art__trust-row art__trust-row--small">
        <span style={{ color: 'var(--orange)' }}>0 · GAME OVER</span>
        <span>100</span>
      </span>
    </span>
  );
}

function IdeaArt() {
  return (
    <span className="art" aria-hidden="true">
      <span className="art__card art__card--idea">
        <span className="art__card-bar art__card-bar--orange">IDEA UNLOCKED</span>
        <span className="art__card-body">
          <span className="art__idea-title">Prestige isn’t expertise</span>
          <span className="art__strip art__strip--grey" style={{ width: '90%' }} />
          <span className="art__strip art__strip--grey" style={{ width: '70%' }} />
        </span>
      </span>
    </span>
  );
}

export function HowTo({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen">
      <SubHeader title="How to Play" aside="2 minute read" onBack={onBack} />
      <main className="screen__main">
        <p className="howto-intro">
          You run a science foundation for ten years. Each year you decide how proposals get judged, then deal with
          whatever happens next.
        </p>

        <ol className="howto-steps" aria-label="Steps">
          <li className="howto-step">
            <SchemeArt />
            <div className="howto-step__text">
              <span className="howto-step__num">1</span>
              <h2>Build your scheme</h2>
              <p>
                In <strong>Edit Scheme</strong>, connect reviewers and selection rules. Each year about{' '}
                {schemeConfig.proposals.basePerYear} applications run through it, and your results come from what
                actually gets funded.
              </p>
            </div>
          </li>
          <li className="howto-step">
            <ScenarioArt />
            <div className="howto-step__text">
              <span className="howto-step__num">2</span>
              <h2>Press Next</h2>
              <p>
                Each year brings a scenario: a scandal, a disagreement, an audit. Pick how your foundation responds.
              </p>
            </div>
          </li>
          <li className="howto-step">
            <TrustArt />
            <div className="howto-step__text">
              <span className="howto-step__num">3</span>
              <h2>Keep public trust up</h2>
              <p>Every choice moves it. Quick fixes can win a little now, but real changes hold up better over time.</p>
            </div>
          </li>
          <li className="howto-step">
            <IdeaArt />
            <div className="howto-step__text">
              <span className="howto-step__num">4</span>
              <h2>Collect ideas</h2>
              <p>Your choices unlock idea cards about how science earns trust. There are 14 to find.</p>
            </div>
          </li>
        </ol>

        <div className="rules">
          <div className="rules__cell">
            <span className="label">How you win</span>
            <p>Finish ten years. Your grade weighs quality, diversity of ideas and public trust most, then speed and cost.</p>
          </div>
          <div className="rules__cell">
            <span className="label">How you lose</span>
            <p>If public trust hits zero, your funding is pulled and the foundation closes.</p>
          </div>
          <div className="rules__cell">
            <span className="label">Money</span>
            <p>You get {formatMoney(schemeConfig.budget.yearlyIncome)} a year and unspent money rolls over. The strongest reviewers take saving up for.</p>
          </div>
          <div className="rules__cell">
            <span className="label label--navy">Limbo</span>
            <p>“Try again next year” gives proposals a second shot. But applicants who wait too long give up.</p>
          </div>
        </div>
      </main>
      <footer className="sub-foot">
        <NextButton label="Got it" onClick={onBack} />
      </footer>
    </div>
  );
}
