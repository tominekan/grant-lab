import type { IdeaId } from '../content/ideas';
import { schemeConfig } from '../sim/config';
import type { Rng } from '../sim/rng';
import { withoutTryAgainLines } from '../sim/scheme';
import type { Scheme } from '../sim/types';
import { backlogStats, type WorldState } from '../sim/world';

const C = schemeConfig.scenarios;

export type LimboScenarioId = 'stuckInReview' | 'earlyCareerExodus' | 'applicationsDown' | 'resubmissionSuccess';

export type PendingEffect =
  | { year: number; kind: 'trust'; delta: number }
  /** Money added (or, if negative, taken) at the start of the year. */
  | { year: number; kind: 'budget'; delta: number }
  /** "Promise faster reviews": checked next year. */
  | { year: number; kind: 'promiseCheck'; allowRepeat: boolean };

/** The parts of the game state the limbo scenarios read and change. */
export interface LimboSlice {
  world: WorldState;
  scheme: Scheme;
  publicTrust: number;
  budget: number;
  grantsFunded: number;
  ideasUnlocked: IdeaId[];
  /** Times each scenario has fired, by id (limbo and story scenarios share this record). */
  firedScenarios: Partial<Record<string, number>>;
  pending: PendingEffect[];
  forcedScenario: LimboScenarioId | null;
}

export interface ScenarioChoice {
  label: string;
  /** Shown before choosing, e.g. "−$3k" or "$0". */
  costLabel: string;
}

export interface LimboScenario {
  id: LimboScenarioId;
  headline: string;
  clipping: string;
  /** Show the year-by-year non-elite share of applicants with the clipping. */
  showPoolShareChart: boolean;
  choices: [ScenarioChoice, ScenarioChoice];
  trigger: (s: LimboSlice) => boolean;
}

const lastRecords = (w: WorldState, n: number) => w.history.slice(-n);

export const LIMBO_SCENARIOS: LimboScenario[] = [
  {
    id: 'stuckInReview',
    headline: 'Stuck in review: researchers wait years for an answer',
    clipping:
      'Applicants to the fund say they have been told "revise and resubmit" again and again, with no final decision in sight.',
    showPoolShareChart: false,
    choices: [
      { label: 'Clear the backlog by lottery', costLabel: '−$3k' },
      { label: 'Promise faster reviews', costLabel: '$0' },
    ],
    trigger: (s) => {
      const b = backlogStats(s.world);
      return b.backlog >= C.stuckBacklog || b.longestWait >= C.stuckLongestWait;
    },
  },
  {
    id: 'earlyCareerExodus',
    headline: 'Early-career exodus: a rising researcher quits for industry',
    clipping:
      'After two rejections and a year of waiting, a promising young scientist has left research. Fewer applicants from outside the top schools are coming back.',
    showPoolShareChart: true,
    choices: [
      { label: 'Give first-time applicants a fast track', costLabel: '−$2k' },
      { label: 'Say nothing', costLabel: '$0' },
    ],
    trigger: (s) => (lastRecords(s.world, 1)[0]?.droppedNonElite ?? 0) >= C.exodusNonEliteDropouts,
  },
  {
    id: 'applicationsDown',
    headline: 'Applications are down: "why bother applying?"',
    clipping: 'Researchers say the process takes so long that it is no longer worth the effort to apply.',
    showPoolShareChart: true,
    choices: [
      { label: 'Simplify and shorten the process', costLabel: '$0' },
      { label: 'Stay the course', costLabel: '$0' },
    ],
    trigger: (s) => {
      const recent = lastRecords(s.world, C.appsDownYears);
      return recent.length === C.appsDownYears && recent.every((r) => r.backlogAfter >= C.appsDownBacklog);
    },
  },
  {
    id: 'resubmissionSuccess',
    headline: 'Rejected twice, now a breakthrough',
    clipping: 'A project the fund turned down twice was revised, resubmitted, and has now produced a major result.',
    showPoolShareChart: false,
    choices: [
      { label: 'Publicize your feedback process', costLabel: '$0' },
      { label: 'Keep it quiet', costLabel: '$0' },
    ],
    trigger: (s) => lastRecords(s.world, 1)[0]?.starResubmitFunded ?? false,
  },
];

const clampTrust = (t: number) => Math.min(100, Math.max(0, t));
const unlock = (ideas: IdeaId[], id: IdeaId) => (ideas.includes(id) ? ideas : [...ideas, id]);

/** Start of year: apply delayed effects that are due. Call before `nextLimboScenario`. */
export function applyPendingEffects<S extends LimboSlice>(s: S): S {
  const year = s.world.year;
  let next: S = { ...s, pending: s.pending.filter((p) => p.year !== year) };
  for (const effect of s.pending.filter((p) => p.year === year)) {
    if (effect.kind === 'trust') {
      next = { ...next, publicTrust: clampTrust(next.publicTrust + effect.delta) };
    } else if (effect.kind === 'budget') {
      next = { ...next, budget: next.budget + effect.delta };
    } else if (backlogStats(next.world).backlog >= C.stuckBacklog) {
      next = {
        ...next,
        publicTrust: clampTrust(next.publicTrust + C.stuckPromisePenalty),
        ideasUnlocked: unlock(next.ideasUnlocked, 'voiceWithoutVote'),
        forcedScenario: effect.allowRepeat ? 'stuckInReview' : next.forcedScenario,
      };
    }
  }
  return next;
}

/** The limbo scenario that fires this year, if any (highest priority first). */
export function nextLimboScenario(s: LimboSlice): LimboScenario | null {
  if (s.forcedScenario) return LIMBO_SCENARIOS.find((x) => x.id === s.forcedScenario) ?? null;
  return LIMBO_SCENARIOS.find((x) => !s.firedScenarios[x.id] && x.trigger(s)) ?? null;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Apply the player's choice (0 = A, 1 = B). */
export function resolveLimboScenario<S extends LimboSlice>(s: S, id: LimboScenarioId, choice: 0 | 1, rng: Rng): S {
  const year = s.world.year;
  const timesFired = s.firedScenarios[id] ?? 0;
  let n: S = {
    ...s,
    firedScenarios: { ...s.firedScenarios, [id]: timesFired + 1 },
    forcedScenario: s.forcedScenario === id ? null : s.forcedScenario,
  };
  const trust = (d: number) => {
    n = { ...n, publicTrust: clampTrust(n.publicTrust + d) };
  };

  switch (id) {
    case 'stuckInReview':
      if (choice === 0) {
        const shuffled = shuffle(n.world.backlog, rng);
        const winners = shuffled.slice(0, C.stuckLotteryFunded);
        const rest = shuffled.slice(C.stuckLotteryFunded);
        n = {
          ...n,
          budget: n.budget - C.stuckLotteryCost,
          grantsFunded: n.grantsFunded + winners.length,
          world: {
            ...n.world,
            backlog: rest.slice(0, Math.floor(rest.length / 2)),
            resubmitSuccesses: n.world.resubmitSuccesses + winners.length,
          },
          ideasUnlocked: unlock(n.ideasUnlocked, 'trustByResponding'),
          pending: [...n.pending, { year: year + 1, kind: 'trust', delta: 4 }],
        };
        trust(-1);
      } else {
        trust(2);
        n = { ...n, pending: [...n.pending, { year: year + 1, kind: 'promiseCheck', allowRepeat: timesFired === 0 }] };
      }
      break;

    case 'earlyCareerExodus':
      if (choice === 0) {
        n = {
          ...n,
          budget: n.budget - C.exodusFastTrackCost,
          world: {
            ...n.world,
            capExemptYear: year,
            nonEliteDropOut: {
              value: C.exodusFastTrackDropOut,
              fromYear: year,
              untilYear: year + C.exodusFastTrackYears - 1,
            },
          },
        };
      } else {
        n = {
          ...n,
          world: {
            ...n.world,
            nonEliteMultiplier: { value: C.exodusSilenceMultiplier, fromYear: year + 1, untilYear: year + 1 },
          },
        };
      }
      break;

    case 'applicationsDown':
      if (choice === 0) n = { ...n, scheme: withoutTryAgainLines(n.scheme) };
      else {
        n = { ...n, world: { ...n.world, applicantMultiplier: C.appsDownMultiplier } };
        trust(-3);
      }
      break;

    case 'resubmissionSuccess':
      trust(choice === 0 ? 5 : 1);
      n = { ...n, ideasUnlocked: unlock(n.ideasUnlocked, 'feedbackBeatsFlatNo') };
      break;
  }
  return n;
}

/** Year-by-year non-elite share of applicants, for the clipping chart. */
export function poolShareSeries(world: WorldState): { year: number; share: number }[] {
  return world.history.map((r) => ({ year: r.year, share: r.poolNonEliteShare }));
}
