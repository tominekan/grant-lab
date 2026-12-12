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
 * Starting scheme: mainstream experts read a random 50 ("Some") and their best are funded. Accurate but
 * narrow on purpose (~62% of grants go to elite schools, which send ~40% of applications), so the
 * elite-schools exposé grows out of the simulation. Costs ~$8k a year, leaving room to redesign.
 */
export const DEFAULT_SCHEME: Scheme = {
  reviewers: [reviewer('r1', 'relevantExperts', 1)],
  lines: [line(POOL_ID, 'out', 'r1', 'lottery', 'some'), line('r1', 'reviewed', FUNDED_ID, 'best')],
  grantSlots: schemeConfig.defaults.grantSlots,
};

/** Drops every Try-again line ("Applications are down", choice A). */
export function withoutTryAgainLines(scheme: Scheme): Scheme {
  return { ...scheme, lines: scheme.lines.filter((l) => l.kind !== 'tryAgain') };
}
