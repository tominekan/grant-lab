/** Timing of the year-in-review animation (FlowDiagram). */
import type { Scheme } from '../sim/types';

/** Most dots one line draws; a line carrying more is drawn to scale. */
export const MAX_DOTS = 24;

export const TRAVEL_S = 1.1;
export const DOT_GAP_S = 0.05;

/** Seconds between one column setting off and the next. Long schemes run faster so no year drags. */
export const stageSeconds = (columns: number) => Math.min(1.6, 5 / (columns + 1));

/** How long the whole run takes, in milliseconds. */
export function flowDuration(scheme: Scheme): number {
  const columns = Math.max(0, ...scheme.reviewers.map((r) => r.column));
  return Math.round((columns * stageSeconds(columns) + TRAVEL_S + MAX_DOTS * DOT_GAP_S) * 1000);
}
