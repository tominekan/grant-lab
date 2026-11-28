/**
 * View models: the plain data each screen renders. Screens in src/screens/ are presentational:
 * they take one of these views plus callbacks as props and never read GameState directly.
 * src/game/selectors.ts builds these from GameState; App.tsx wires the two together.
 *
 * Money is whole dollars (format with formatMoney from src/components/format.ts).
 */
import type { ReviewerType } from '../sim/config';
import type { Mission } from './state';

export interface IdeaCardView {
  id: string;
  /** e.g. "06" */
  number: string;
  title: string;
  text: string;
  unlocked: boolean;
}

export interface MissionView {
  id: Mission;
  /** Roman numeral, e.g. "I." */
  numeral: string;
  title: string;
  description: string;
  /** What the grade weighs, 1–3 pips each. */
  weights: { label: string; pips: 1 | 2 | 3 }[];
}

export interface HubView {
  year: number;
  totalYears: number;
  mission: MissionView | null;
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

export interface ResultsView {
  outcome: 'won' | 'lost';
  yearsPlayed: number;
  totalYears: number;
  mission: MissionView;
  /** Letter grade, e.g. "B+" */
  grade: string;
  /** e.g. "Trusted Institution" */
  rank: string;
  /** Public trust at the end of each year played, starting with the opening value. */
  trustSeries: number[];
  /** The same run graded under each of the other missions. */
  otherMissions: { mission: MissionView; grade: string }[];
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
