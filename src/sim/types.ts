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
  acceptCut: number;
  rejectCut: number;
}

/** 'out' is the Application pool's only port. */
export type Port = 'out' | 'all' | 'accepted' | 'needsReview' | 'rejected';

export type LineKind = 'top' | 'random' | 'lottery' | 'passAll' | 'secondChance' | 'resubmit';

export interface Line {
  id: string;
  from: string;
  port: Port;
  to: string;
  kind: LineKind;
  /** Ignored by 'passAll' (and by 'resubmit' when it passes all). */
  k: number;
  /** Resubmit lines only: pass all (default) or a Random k sample. */
  take?: 'all' | 'random';
  /** Fan-out claim order among lines leaving the same port (1 claims first). */
  order: number;
}

export interface Scheme {
  reviewers: ReviewerNode[];
  lines: Line[];
  grantSlots: number;
}
