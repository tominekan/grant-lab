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
  budget: number;
  /** Forecast cost of the current scheme for one year, for the split budget bar. */
  schemeYearlyCost: number;
  ideasFound: number;
  ideasTotal: number;
  reviewerBlocks: number;
  /** The scheme costs more than the money left, so the year can't start until it is made cheaper. */
  cantAfford: boolean;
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
  /** e.g. "−$4k" or "$0" */
  costLabel: string;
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
  /** Draws a 0–100 bar under the row, with the part that changed picked out. */
  bar?: { before: number; after: number };
}

export interface OutcomeView {
  year: number;
  totalYears: number;
  choiceLabel: string;
  /** The Daily Ledger, next morning. */
  headline: string;
  changes: StatChange[];
  explanation?: string;
  idea: IdeaCardView | null;
  ideasTotal: number;
  /** The next screen is the results: the final year is over, or public trust hit 0. */
  lastScreen: boolean;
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
  /** Averages over the years played, 1–10. */
  averages: { label: string; value: number }[];
  ideas: IdeaCardView[];
}
