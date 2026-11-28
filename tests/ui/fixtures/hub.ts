import type { HubView, IdeaCardView, MissionView, NewsItem, ReviewerTypeView } from '../../../src/game/views';

const UNDERREP_TIP =
  'Reviewers from outside the usual elite institutions. They are just as accurate as their mainstream counterparts. ' +
  'They cost a little more only because there are fewer of them to recruit.';

export function missionViews(overrides: Partial<MissionView>[] = []): MissionView[] {
  const base: MissionView[] = [
    {
      id: 'fastCheap',
      numeral: 'I.',
      title: 'Fast & cheap',
      description: 'Decide quickly and keep review costs low, so more money reaches research.',
      weights: [
        { label: 'Speed', pips: 3 },
        { label: 'Cost', pips: 3 },
        { label: 'Quality', pips: 1 },
        { label: 'Diversity of ideas', pips: 1 },
        { label: 'Public trust', pips: 1 },
      ],
    },
    {
      id: 'reliable',
      numeral: 'II.',
      title: 'Reliable',
      description: 'Avoid funding work that turns out to be wrong or useless.',
      weights: [
        { label: 'Speed', pips: 1 },
        { label: 'Cost', pips: 1 },
        { label: 'Quality', pips: 3 },
        { label: 'Diversity of ideas', pips: 1 },
        { label: 'Public trust', pips: 1 },
      ],
    },
    {
      id: 'boldIdeas',
      numeral: 'III.',
      title: 'Bold ideas',
      description: 'Take chances on risky, unusual proposals that experts might pass over.',
      weights: [
        { label: 'Speed', pips: 1 },
        { label: 'Cost', pips: 1 },
        { label: 'Quality', pips: 1 },
        { label: 'Diversity of ideas', pips: 3 },
        { label: 'Public trust', pips: 1 },
      ],
    },
    {
      id: 'fairInclusive',
      numeral: 'IV.',
      title: 'Fair & inclusive',
      description: 'Spread funding widely and give affected communities a real say.',
      weights: [
        { label: 'Speed', pips: 1 },
        { label: 'Cost', pips: 1 },
        { label: 'Quality', pips: 1 },
        { label: 'Diversity of ideas', pips: 2 },
        { label: 'Public trust', pips: 3 },
      ],
    },
  ];
  return base.map((m, i) => ({ ...m, ...(overrides[i] ?? {}) }));
}

export function hubView(overrides: Partial<HubView> = {}): HubView {
  return {
    year: 3,
    totalYears: 10,
    mission: missionViews()[2],
    publicTrust: 72,
    budget: 14000,
    schemeYearlyCost: 8000,
    grantsFunded: 16,
    ideasFound: 5,
    ideasTotal: 14,
    backlog: 0,
    reviewerBlocks: 3,
    lastYearSummary: 'Eight grants funded. The press called your process "fast, but narrow."',
    upNext: 'A reporter has been asking questions about your committee.',
    ...overrides,
  };
}

export function ideaViews(unlockedIds: string[] = ['a', 'c']): IdeaCardView[] {
  const all = [
    { id: 'a', number: '01', title: 'Values are part of the science', text: 'Deciding what counts as good enough is always a choice about which mistakes matter most.' },
    { id: 'b', number: '03', title: 'A fair lottery', text: 'When good proposals cannot be ranked, a random draw among those that clear a bar is honest.' },
    { id: 'c', number: '06', title: 'Prestige is not expertise', text: 'A panel judges better when people with different backgrounds can challenge each other.' },
    { id: 'd', number: '07', title: 'Trust is earned by responding', text: 'Owning a mistake and explaining the fix builds trust that is deserved.' },
  ];
  return all.map((i) => ({ ...i, unlocked: unlockedIds.includes(i.id) }));
}

export function reviewerTypeViews(overrides: Partial<ReviewerTypeView>[] = []): ReviewerTypeView[] {
  const base: ReviewerTypeView[] = [
    { type: 'generalPopulation', label: 'General Population', C: 2, S: 5, Q: 3, D: 8, inScheme: 0 },
    { type: 'generalScientists', label: 'General Scientists', C: 5, S: 5, Q: 5, D: 5, inScheme: 2 },
    { type: 'relevantExperts', label: 'Relevant Experts', C: 8, S: 4, Q: 9, D: 3, inScheme: 1 },
    { type: 'underrepGeneralScientists', label: 'Underrepresented General Scientists', C: 6, S: 4, Q: 5, D: 9, tooltip: UNDERREP_TIP, inScheme: 0 },
    { type: 'underrepRelevantExperts', label: 'Underrepresented Relevant Experts', C: 9, S: 3, Q: 9, D: 9, tooltip: UNDERREP_TIP, inScheme: 4 },
  ];
  return base.map((t, i) => ({ ...t, ...(overrides[i] ?? {}) }));
}

export const UNDERREP_TOOLTIP_TEXT = UNDERREP_TIP;

export function newsItems(items?: NewsItem[]): NewsItem[] {
  return (
    items ?? [
      { year: 1, headline: 'New foundation opens its doors', tone: 'neutral' },
      { year: 3, headline: 'Elite schools take most grants', tone: 'bad' },
      { year: 2, headline: 'First results published on time', tone: 'good' },
    ]
  );
}

/** True if the text contains an emoji / pictograph. */
export function hasEmoji(text: string): boolean {
  return /\p{Extended_Pictographic}/u.test(text);
}
