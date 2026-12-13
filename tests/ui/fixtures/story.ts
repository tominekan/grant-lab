import type {
  IdeaCardView,
  ResultsView,
  ScenarioView,
} from '../../../src/game/views';

export function ideaCardView(over: Partial<IdeaCardView> = {}): IdeaCardView {
  return {
    id: 'prestige',
    number: '06',
    title: "Prestige isn't expertise",
    text: 'A panel judges better when people with different backgrounds can challenge each other.',
    unlocked: true,
    ...over,
  };
}

export function scenarioView(over: Partial<ScenarioView> = {}): ScenarioView {
  return {
    year: 3,
    totalYears: 10,
    publicTrust: 72,
    budget: 14000,
    headline: "Five universities took 80% of the Open Science Fund's grants",
    dek: "Critics say the fund's committee funds people who look like itself.",
    chart: {
      kind: 'bars',
      title: "Share of last year's grants",
      rows: [
        { label: '5 elite schools', value: 0.8, display: '80%', tone: 'orange' },
        { label: 'Everyone else', value: 0.2, display: '20%', tone: 'ink' },
      ],
    },
    prompt: 'Reporters want a statement by Friday.',
    choices: [
      {
        letter: 'A',
        label: 'Redesign the process',
        description: 'Bring in reviewers from other schools and publish what went wrong.',
        costs: ['−$4k', '−$300 a year'],
        keep: 'You have to keep this change for two years.',
        disabled: false,
      },
      {
        letter: 'B',
        label: 'Say nothing',
        description: 'Keep the scheme as it is.',
        costs: ['$0'],
        disabled: false,
      },
    ],
    ...over,
  };
}

export function resultsView(over: Partial<ResultsView> = {}): ResultsView {
  const ideas: IdeaCardView[] = Array.from({ length: 14 }, (_, i) =>
    ideaCardView({
      id: `idea${i + 1}`,
      number: String(i + 1).padStart(2, '0'),
      title: i < 6 ? `Found idea ${i + 1}` : `Secret locked title ${i + 1}`,
      text: i < 6 ? `Found text ${i + 1}` : `Secret locked text ${i + 1}`,
      unlocked: i < 6,
    }),
  );
  return {
    outcome: 'won',
    yearsPlayed: 10,
    totalYears: 10,
    grade: 'A−',
    rank: 'Trusted Editor',
    trustSeries: [60, 62, 65, 63, 66, 70, 72, 75, 77, 79, 81],
    averages: [
      { label: 'Speed', value: '7', unit: 'out of 10' },
      { label: 'Cost', value: '$10.9k', unit: 'a year' },
      { label: 'Quality', value: '8', unit: 'out of 10' },
      { label: 'Diversity', value: '4.5', unit: 'out of 10' },
    ],
    ideas,
    ...over,
  };
}
