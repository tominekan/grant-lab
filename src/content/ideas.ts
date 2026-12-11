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
  | 'feedbackBeatsFlatNo'
  | 'pipelinePromise'
  | 'freedomWithResponsibility'
  | 'whatWouldChangeMind'
  | 'honestBroker'
  | 'sharedStandards'
  | 'takingOnlyUseful'
  | 'consensusNotOnlySignal';

export const IDEAS: Record<IdeaId, IdeaCard> = {
  valuesInScience: {
    id: 'valuesInScience',
    number: '01',
    title: 'Values are part of the science',
    text: 'Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most.',
  },
  pipelinePromise: {
    id: 'pipelinePromise',
    number: '02',
    title: 'The pipeline promise',
    text: '"Basic research always pays off later" is a hopeful assumption, with little systematic evidence behind it.',
  },
  fairLottery: {
    id: 'fairLottery',
    number: '03',
    title: 'A fair lottery',
    text: "When good proposals can't be reliably ranked, a random draw among those that clear a quality bar is honest.",
  },
  freedomWithResponsibility: {
    id: 'freedomWithResponsibility',
    number: '04',
    title: 'Freedom with responsibility',
    text: 'Researchers are responsible for the harms of their work that they can see coming, even in "pure" research.',
  },
  whatWouldChangeMind: {
    id: 'whatWouldChangeMind',
    number: '05',
    title: 'What would change your mind?',
    text: 'A trustworthy expert can say what evidence would change their view.',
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
  honestBroker: {
    id: 'honestBroker',
    number: '08',
    title: 'Honest broker',
    text: 'Lay out the options and what each would do, instead of claiming the science dictates one policy.',
  },
  voiceWithoutVote: {
    id: 'voiceWithoutVote',
    number: '09',
    title: 'A voice without a vote',
    text: "Input that can't change outcomes is only a gesture.",
  },
  sharedStandards: {
    id: 'sharedStandards',
    number: '10',
    title: 'Shared standards',
    text: 'Criticism only works when both sides answer to some standards they agree on.',
  },
  disagreementNotFailure: {
    id: 'disagreementNotFailure',
    number: '11',
    title: "Disagreement isn't failure",
    text: 'Reporting a split along with the evidence on each side can keep trust.',
  },
  takingOnlyUseful: {
    id: 'takingOnlyUseful',
    number: '12',
    title: "Taking only what's useful",
    text: "Using a community's knowledge selectively, on your own terms, is taking, not including.",
  },
  consensusNotOnlySignal: {
    id: 'consensusNotOnlySignal',
    number: '13',
    title: "Consensus isn't the only signal",
    text: 'Most science that matters for policy has no consensus yet. How scientists respond to the evidence matters too.',
  },
  feedbackBeatsFlatNo: {
    id: 'feedbackBeatsFlatNo',
    number: '14',
    title: 'Feedback beats a flat no',
    text: "Telling applicants why and letting them try again can find good work a single yes/no would miss — but only if the wait doesn't drive them away.",
  },
};
