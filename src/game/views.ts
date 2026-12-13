/**
 * View models: the plain data each screen renders. Screens in src/screens/ are presentational:
 * they take one of these views plus callbacks as props and never read GameState directly.
 * src/game/selectors.ts builds these from GameState; App.tsx wires the two together.
 *
 * Money is whole dollars (format with formatMoney from src/components/format.ts).
 */
import type { LineFlow } from '../sim/simulate';
import type { Scheme } from '../sim/types';

export interface IdeaCardView {
  id: string;
  /** e.g. "06" */
  number: string;
  title: string;
  text: string;
  unlocked: boolean;
}

export interface HubView {
  year: number;
  totalYears: number;
  publicTrust: number;
  /** What the choice just made did to public trust (0 if nothing). */
  trustChange: number;
  /** The idea that choice unlocked. */
  newIdea: IdeaCardView | null;
  budget: number;
  /** Estimated cost of the current scheme for one year, for the split budget bar. */
  schemeYearlyCost: number;
  ideasFound: number;
  ideasTotal: number;
  reviewerBlocks: number;
  /** The scheme costs more than the money left, so the year can't start until it is made cheaper. */
  cantAfford: boolean;
  /** Promises the scheme breaks as it stands: which one, what the scheme must look like, and until when. */
  brokenPromises: { name: string; rule: string }[];
}

export type ChartSpec =
  | {
      kind: 'bars';
      title: string;
      rows: { label: string; value: number /* 0–1 */; display: string; tone: 'orange' | 'ink' }[];
    }
  | {
      kind: 'line';
      title: string;
      /** y in 0–1; x is the year. */
      points: { x: number; y: number }[];
      yFormat: 'percent' | 'number';
    };

export interface ChoiceView {
  letter: 'A' | 'B';
  label: string;
  description: string;
  /** One-off money, then the yearly difference, e.g. "−$4k" and "−$2.6k a year". Just "$0" if neither. */
  costs: string[];
  /** For a choice that changes the scheme: how long the change has to stay. */
  keep?: string;
  /** Earlier promises this choice would break. */
  warnings?: string[];
  disabled: boolean;
  /** Shown when disabled, e.g. "Not enough budget". */
  disabledReason?: string;
}

export interface ScenarioView {
  year: number;
  totalYears: number;
  publicTrust: number;
  budget: number;
  headline: string;
  /** Italic standfirst under the headline. */
  dek: string;
  chart: ChartSpec | null;
  /** Paragraph under "What do you do?" */
  prompt: string;
  choices: [ChoiceView, ChoiceView];
}

export interface StatChange {
  label: string;
  /** e.g. "$14k → $10k" or "72 → 70 now" */
  detail: string;
  /** Optional muted suffix, e.g. "+3 from earlier choices" */
  note?: string;
  /** e.g. "−4k", "+3", "0". Empty when there is nothing to compare with. */
  delta: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface ReviewedProposalView {
  id: number;
  title: string;
  /** From one of the five elite schools. */
  elite: boolean;
  /** An unusually novel idea. */
  bold: boolean;
  /** What it was really worth. */
  worth: 'Excellent' | 'Strong' | 'Fair' | 'Weak';
  /** Missed proposals only: why, e.g. "Never read" */
  reason?: string;
}

export interface YearReviewView {
  year: number;
  totalYears: number;
  /** The scheme that ran, for the diagram. */
  scheme: Scheme;
  flow: Record<string, LineFlow>;
  reviewedBy: Record<string, number>;
  applied: number;
  /** One line summing up the year, e.g. "You funded 3 of the 9 excellent proposals." */
  title: string;
  /** Why the others were missed, and who they came from. */
  lesson: string;
  funded: ReviewedProposalView[];
  missed: ReviewedProposalView[];
  /** Missed excellent proposals not in the `missed` list. */
  moreMissed: number;
  /** Quality, diversity, public trust and budget. */
  stats: StatChange[];
  /** Public trust hit 0: the next screen is the results. */
  gameOver: boolean;
}

export interface ResultsView {
  outcome: 'won' | 'lost';
  yearsPlayed: number;
  totalYears: number;
  /** Letter grade, e.g. "B+" */
  grade: string;
  /** e.g. "Trusted Institution" */
  rank: string;
  /** Public trust at the end of each year played, starting with the opening value. */
  trustSeries: number[];
  /** Averages over the years played, e.g. "7.4" "out of 10" or "$10.9k" "a year". */
  averages: { label: string; value: string; unit: string }[];
  ideas: IdeaCardView[];
}
