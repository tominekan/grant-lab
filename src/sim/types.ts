import type { ReviewerType } from './config';

export type { ReviewerType };

export interface Proposal {
  id: number;
  trueQuality: number;
  novelty: number;
  elite: boolean;
  scores: number[];
  /** Average of `scores`; undefined until the proposal has been reviewed. */
  panelScore?: number;
  resubmissions: number;
  yearsWaiting: number;
}

export const POOL_ID = 'pool';
export const FUNDED_ID = 'funded';

export interface ReviewerNode {
  id: string;
  type: ReviewerType;
  /** Board column (1 = first reviewer column). Layout only; the simulation ignores it. */
  column: number;
  /** Quality bar, 0–1: a panel score below it is turned down. */
  bar: number;
}

/**
 * 'out' is the Application pool's only port. A reviewer block has two: 'reviewed' holds everything
 * it scored, 'turnedDown' only what fell below its quality bar.
 */
export type Port = 'out' | 'reviewed' | 'turnedDown';

export type LineKind = 'best' | 'lottery' | 'everyone' | 'tryAgain';

/** How much a Best or Lottery line lets through. The counts behind each are in config (`lineSizes`). */
export type LineSize = 'few' | 'some' | 'many';

export interface Line {
  id: string;
  from: string;
  port: Port;
  to: string;
  kind: LineKind;
  /** Only used by Best and Lottery lines that don't end at Funded (those fill the grant slots). */
  size: LineSize;
}

export interface Scheme {
  reviewers: ReviewerNode[];
  lines: Line[];
  grantSlots: number;
}
