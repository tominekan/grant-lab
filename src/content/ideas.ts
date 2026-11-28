/** Idea cards. Plain language only: no author names or citations in the game. */
export interface IdeaCard {
  id: IdeaId;
  number: string;
  title: string;
  text: string;
}

export type IdeaId =
  | 'valuesInScience'
  | 'fairLottery'
  | 'prestigeNotExpertise'
  | 'trustByResponding'
  | 'voiceWithoutVote'
  | 'disagreementNotFailure'
  | 'feedbackBeatsFlatNo';

export const IDEAS: Record<IdeaId, IdeaCard> = {
  valuesInScience: {
    id: 'valuesInScience',
    number: '01',
    title: 'Values are part of the science',
    text: 'Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most.',
  },
  fairLottery: {
    id: 'fairLottery',
    number: '03',
    title: 'A fair lottery',
    text: "When good proposals can't be reliably ranked, a random draw among those that clear a quality bar is honest.",
  },
  prestigeNotExpertise: {
    id: 'prestigeNotExpertise',
    number: '06',
    title: "Prestige isn't expertise",
    text: 'A panel judges better when people with different backgrounds can challenge each other, and when authority comes from knowing the subject, not where you work.',
  },
  trustByResponding: {
    id: 'trustByResponding',
    number: '07',
    title: 'Trust is earned by responding',
    text: 'Owning a mistake and explaining the fix builds trust that is deserved.',
  },
  voiceWithoutVote: {
    id: 'voiceWithoutVote',
    number: '09',
    title: 'A voice without a vote',
    text: "Input that can't change outcomes is only a gesture.",
  },
  disagreementNotFailure: {
    id: 'disagreementNotFailure',
    number: '11',
    title: "Disagreement isn't failure",
    text: 'Reporting a split along with the evidence on each side can keep trust.',
  },
  feedbackBeatsFlatNo: {
    id: 'feedbackBeatsFlatNo',
    number: '—',
    title: 'Feedback beats a flat no',
    text: "Telling applicants why and letting them try again can find good work a single yes/no would miss — but only if the wait doesn't drive them away.",
  },
};
