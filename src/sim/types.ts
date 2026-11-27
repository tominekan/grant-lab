export type SourceType = 'applicationPool' | 'paperDatabase';

export type ReviewerType =
  | 'scienceExperts'
  | 'relevantExperts'
  | 'reviewCommittee'
  | 'generalPublic'
  | 'affectedCommunity'
  | 'journalists'
  | 'citizenJury';

export type RuleKind = 'random' | 'top' | 'lottery';

export type SideLinkKind = 'audits' | 'advises';

export interface StageReviewer {
  type: ReviewerType;
  count: number;
}

export interface SideLink {
  kind: SideLinkKind;
  by: ReviewerType;
}

/** The selection rule that sits on the way into a stage (or into Fund). */
export interface SelectionRule {
  kind: RuleKind;
  k: number;
}

export interface Stage {
  id: string;
  /** Rule applied to proposals coming into this stage. */
  ruleIn: SelectionRule;
  reviewers: StageReviewer[];
  sideLinks: SideLink[];
}

/** Source → stages[0] → stages[1] → … → Fund. */
export interface Scheme {
  source: SourceType;
  stages: Stage[];
  /** Rule applied to the last stage's output to pick grants. */
  fundRule: SelectionRule;
}

export interface Proposal {
  id: number;
  quality: number;
  novelty: number;
  field: string;
  prestige: number;
}
