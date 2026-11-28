import type {
  IdeaCardView,
  MissionView,
  OutcomeView,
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

export function missionView(over: Partial<MissionView> = {}): MissionView {
  return {
    id: 'boldIdeas',
    numeral: 'III.',
    title: 'Bold ideas',
    description: 'Back risky, original work.',
    weights: [{ label: 'Diversity of ideas', pips: 3 }],
    ...over,
  } as MissionView;
}

export function scenarioView(over: Partial<ScenarioView> = {}): ScenarioView {
  return {
    year: 3,
    totalYears: 10,
    publicTrust: 72,
    budget: 14000,
    section: 'SCIENCE · MONDAY',
    headline: "Five universities took 80% of the Open Science Fund's grants",
    dek: "Critics say the foundation's committee funds people who look like itself.",
    chart: {
      kind: 'bars',
      title: "Share of last year's grants",
      rows: [
        { label: '5 elite schools', value: 0.8, display: '80%', tone: 'orange' },
        { label: 'Everyone else', value: 0.2, display: '20%', tone: 'ink' },
      ],
    },
    kicker: 'THE STORY IS EVERYWHERE',
    prompt: 'Reporters want a statement by Friday.',
    choices: [
      {
        letter: 'A',
        label: 'Redesign the process',
        description: 'Bring in reviewers from other schools and publish what went wrong.',
        costLabel: '−$4k',
        disabled: false,
      },
      {
        letter: 'B',
        label: 'Say nothing',
        description: 'Keep the scheme as it is.',
        costLabel: '$0',
        disabled: false,
      },
    ],
    ...over,
  };
}

export function outcomeView(over: Partial<OutcomeView> = {}): OutcomeView {
  return {
    year: 3,
    totalYears: 10,
    choiceLetter: 'A',
    choiceLabel: 'Redesign the process',
    stamp: { text: 'ACCEPTED', tone: 'navy' },
    title: 'The redesign holds up.',
    headline: 'Foundation admits its panel was too narrow, brings in outside reviewers',
    changes: [
      { label: 'Budget', detail: '$14k → $10k', delta: '−4k', tone: 'bad' },
      {
        label: 'Public trust',
        detail: '72 → 70 now',
        note: 'expected to reach 78 by year 5',
        delta: '−2',
        tone: 'bad',
      },
      { label: 'Diversity of ideas', detail: '3 → 6 out of 10', delta: '+3', tone: 'good' },
    ],
    explanation: 'Owning a mistake costs a little trust at first.',
    idea: ideaCardView(),
    ideasTotal: 14,
    nextUp: 'Next up: Year 4. Your new committee is in place.',
    gameOver: false,
    ...over,
  };
}

const TITLES = ['Fast & cheap', 'Reliable', 'Fair & inclusive'];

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
    mission: missionView(),
    grade: 'A−',
    rank: 'Trusted Editor',
    trustSeries: [60, 62, 65, 63, 66, 70, 72, 75, 77, 79, 81],
    otherMissions: [
      { mission: missionView({ id: 'fastCheap', numeral: 'I.', title: TITLES[0] }), grade: 'B' },
      { mission: missionView({ id: 'reliable', numeral: 'II.', title: TITLES[1] }), grade: 'C+' },
      { mission: missionView({ id: 'fairInclusive', numeral: 'IV.', title: TITLES[2] }), grade: 'D' },
    ],
    averages: [
      { label: 'Speed', value: 7 },
      { label: 'Cost', value: 5 },
      { label: 'Quality', value: 8 },
      { label: 'Diversity', value: 4 },
    ],
    grantsFunded: 64,
    ideas,
    ...over,
  };
}
