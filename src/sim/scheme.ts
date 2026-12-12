import { schemeConfig, type ReviewerType } from './config';
import { FUNDED_ID, POOL_ID, type Line, type LineKind, type LineSize, type Port, type ReviewerNode, type Scheme } from './types';

export function reviewer(id: string, type: ReviewerType, column = 1): ReviewerNode {
  return {
    id,
    type,
    column,
    bar: schemeConfig.defaults.bar,
  };
}

let lineSeq = 0;
export function line(
  from: string,
  port: Port,
  to: string,
  kind: LineKind,
  size: LineSize = 'some',
): Line {
  return { id: `line-${++lineSeq}`, from, port, to, kind, size };
}

/**
 * Starting scheme: the General Population reads every application (standing in for a funder's first
 * check), mainstream experts read a "Few" shortlist, and their best are funded. The final pick is
 * narrow on purpose (~56% of grants go to elite schools, which send ~40% of applications), so the
 * elite-schools exposé grows out of the simulation. Costs ~$10.6k a year.
 */
export const DEFAULT_SCHEME: Scheme = {
  reviewers: [reviewer('r1', 'generalPopulation', 1), reviewer('r2', 'relevantExperts', 2)],
  lines: [
    line(POOL_ID, 'out', 'r1', 'everyone'),
    line('r1', 'reviewed', 'r2', 'best', 'few'),
    line('r2', 'reviewed', FUNDED_ID, 'best'),
  ],
  grantSlots: schemeConfig.defaults.grantSlots,
};

/** Drops every Try-again line ("Applications are down", choice A). */
export function withoutTryAgainLines(scheme: Scheme): Scheme {
  return { ...scheme, lines: scheme.lines.filter((l) => l.kind !== 'tryAgain') };
}
