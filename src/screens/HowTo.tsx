import { NextButton } from '../components/NextButton';
import { formatMoney } from '../components/format';
import { schemeConfig } from '../sim/config';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

const STEPS: [string, string][] = [
  [
    'Build your scheme',
    `About ${schemeConfig.proposals.basePerYear} applications arrive each year. Choose who reviews them and how the winners are picked. Drag reviewers onto the board, then drag from a dot to connect them.`,
  ],
  ['See what it funded', 'Press Next to run the year. You see which proposals won, and which excellent ones your scheme missed.'],
  ['Respond to the news', 'A story breaks about your foundation. Your choice can cost money, and it moves public trust now and in later years.'],
];

const RULES: [string, string][] = [
  ['Winning', 'Keep the foundation open for ten years. Your grade counts quality, diversity and public trust most, then speed and cost.'],
  ['Losing', 'If public trust reaches zero, the foundation closes.'],
  ['Money', `You get ${formatMoney(schemeConfig.budget.yearlyIncome)} a year, and what you don’t spend rolls over.`],
];

/** What the C, S, Q and D on a reviewer block mean. */
const STATS: [string, string][] = [
  ['Cost', 'the price of each proposal they read'],
  ['Speed', 'how quickly they work'],
  ['Quality', 'how accurately they judge'],
  ['Diversity', 'how fairly they treat unusual ideas and people outside the elite schools'],
];

export function HowTo({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen">
      <SubHeader title="How to Play" onBack={onBack} />
      <main className="screen__main howto">
        <ol className="howto__steps" aria-label="Each year">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="howto__num" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <dl className="howto__rules">
          {RULES.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
          <div>
            <dt>Reviewers</dt>
            <dd>
              Each kind is scored from 1 to 10 on four things.
              <ul>
                {STATS.map(([name, text]) => (
                  <li key={name}>
                    <b>{name}:</b> {text}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      </main>
      <footer className="sub-foot">
        <NextButton label="Got it" onClick={onBack} />
      </footer>
    </div>
  );
}
