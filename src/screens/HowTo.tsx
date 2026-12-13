import { NextButton } from '../components/NextButton';
import { formatMoney } from '../components/format';
import { schemeConfig } from '../sim/config';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

type Entry = [name: string, text: string];

const STEPS: Entry[] = [
  [
    'Build your scheme',
    `About ${schemeConfig.proposals.basePerYear} people apply for a grant each year. You decide who reads their proposals and how the winners are picked. Drag a reviewer onto the board, then drag from a dot to connect it. Clicking or tapping works too.`,
  ],
  ['See what it funded', 'Press Next to run the year. You’ll see which proposals won, and which excellent ones you missed.'],
  ['Respond to the news', 'A story breaks about your fund, and you choose what to do. Your choice can cost money, and it changes public trust now and in later years.'],
];

const RULES: Entry[] = [
  ['Winning', 'Keep the fund open for ten years. Quality, diversity and public trust count most toward your grade, then speed and cost.'],
  ['Losing', 'If public trust reaches zero, the fund closes.'],
  ['Money', `You get ${formatMoney(schemeConfig.budget.yearlyIncome)} a year, and you keep what you don’t spend.`],
  [
    'Promises',
    'Some choices change your scheme, and you have to keep that change for two years. If you undo it early, you lose trust or money. The hub warns you before you start the year.',
  ],
];

/** What each output and each kind of line does. */
const LINES: Entry[] = [
  ['Passed', 'the proposals a reviewer thinks are good enough'],
  ['Turned down', 'all the others'],
  ['Best', 'a line that takes the highest scores'],
  ['Lottery', 'a line that picks at random'],
  ['Everyone', 'a line that takes them all'],
  ['Few, Some or Many', 'how many proposals a line takes'],
];

/** What the C, S, Q and D on a reviewer block mean. */
const STATS: Entry[] = [
  ['Cost', 'how much they charge for each proposal (lower is cheaper)'],
  ['Speed', 'how quickly they work'],
  ['Quality', 'how accurately they judge'],
  ['Diversity', 'how fairly they treat unusual ideas and people outside the elite schools'],
];

const Terms = ({ items }: { items: Entry[] }) => (
  <ul>
    {items.map(([name, text]) => (
      <li key={name}>
        <b>{name}:</b> {text}
      </li>
    ))}
  </ul>
);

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
        </dl>
        <section className="howto__terms">
          <h2>Dots and lines</h2>
          <p>Each reviewer has two dots, and the lines you draw from them decide where proposals go next.</p>
          <Terms items={LINES} />
        </section>
        <section className="howto__terms">
          <h2>Reviewers</h2>
          <p>Each kind is rated from 1 to 10 on four things.</p>
          <Terms items={STATS} />
        </section>
      </main>
      <footer className="sub-foot">
        <NextButton label="Got it" onClick={onBack} />
      </footer>
    </div>
  );
}
