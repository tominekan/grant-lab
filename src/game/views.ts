/**
 * View models: the plain data each screen renders. Screens in src/screens/ are presentational:
 * they take one of these views plus callbacks as props and never read GameState directly.
 * src/game/selectors.ts builds these from GameState; App.tsx wires the two together.
 *
 * Money is whole dollars (format with formatMoney from src/components/format.ts).
 */
import type { ReviewerType } from '../sim/config';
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
  grantsFunded: number;
  ideasFound: number;
  ideasTotal: number;
  /** Proposals in limbo. Show the tile only when > 0. */
  backlog: number;
  reviewerBlocks: number;
  /** One or two sentences about last year; null in year 1. */
  lastYearSummary: string | null;
  /** Teaser for the next scenario shown in the bottom bar. */
  upNext: string;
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
  /** Newspaper section line, e.g. "SCIENCE · MONDAY" */
  section: string;
  headline: string;
  /** Italic standfirst under the headline. */
  dek: string;
  chart: ChartSpec | null;
  /** Small orange kicker above "What do you do?", e.g. "THE STORY IS EVERYWHERE" */
  kicker: string;
  /** Paragraph under "What do you do?" */
  prompt: string;
  choices: [ChoiceView, ChoiceView];
}

export interface StatChange {
  label: string;
  /** e.g. "$14k → $10k" or "72 → 70 now" */
  detail: string;
  /** Optional muted suffix, e.g. "expected to reach 78 by year 5" */
  note?: string;
  /** e.g. "−4k", "+3", "0" */
  delta: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface OutcomeView {
  year: number;
  totalYears: number;
  /** null for a quiet year with no scenario. */
  choiceLetter: 'A' | 'B' | null;
  choiceLabel: string;
  stamp: { text: string; tone: 'navy' | 'orange' };
  title: string;
  /** The Daily Ledger, next morning. */
  headline: string;
  changes: StatChange[];
  explanation: string;
  idea: IdeaCardView | null;
  ideasTotal: number;
  /** Footer line, e.g. "Next up: Year 4." */
  nextUp: string;
  /** True when trust hit 0: the Next button leads to the results screen. */
  gameOver: boolean;
}

export interface ReviewedProposalView {
  id: number;
  title: string;
  /** e.g. "Elite school · Bold idea" */
  origin: string;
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
  quality: StatChange;
  diversity: StatChange;
  nextUp: string;
  /** True after the final year: the next screen is the results. */
  lastYear: boolean;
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
  grantsFunded: number;
  ideas: IdeaCardView[];
}

export interface ReviewerTypeView {
  type: ReviewerType;
  label: string;
  C: number;
  S: number;
  Q: number;
  D: number;
  tooltip?: string;
  /** How many blocks of this type are in the current scheme. */
  inScheme: number;
}

export interface NewsItem {
  year: number;
  headline: string;
  tone: 'good' | 'bad' | 'neutral';
}
