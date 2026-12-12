import type { HubView, IdeaCardView } from '../../../src/game/views';

export function hubView(overrides: Partial<HubView> = {}): HubView {
  return {
    year: 3,
    totalYears: 10,
    publicTrust: 72,
    trustChange: 0,
    newIdea: null,
    budget: 14000,
    schemeYearlyCost: 8000,
    ideasFound: 5,
    ideasTotal: 14,
    reviewerBlocks: 3,
    cantAfford: false,
    brokenPromises: [],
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

/** True if the text contains an emoji / pictograph. */
export function hasEmoji(text: string): boolean {
  return /\p{Extended_Pictographic}/u.test(text);
}
