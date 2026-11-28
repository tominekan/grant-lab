/**
 * Every tunable number in the scheme model. Balancing should only ever touch this file.
 * Money is in whole dollars.
 */

export type ReviewerType =
  | 'generalPopulation'
  | 'generalScientists'
  | 'relevantExperts'
  | 'underrepGeneralScientists'
  | 'underrepRelevantExperts';

export interface BlockStats {
  label: string;
  /** Cost, Speed, Quality, Diversity on a 1–10 scale. */
  C: number;
  S: number;
  Q: number;
  D: number;
  tooltip?: string;
}

const UNDERREP_TOOLTIP =
  'Reviewers from outside the usual elite institutions and from groups often left off review panels. ' +
  'They are just as accurate as their mainstream counterparts. They cost a little more and take a little ' +
  'longer only because there are fewer of them to recruit, and the ones there are get asked to review constantly.';

export const schemeConfig = {
  proposals: {
    basePerYear: 200,
    qualityMean: 0.5,
    qualitySD: 0.15,
    eliteShare: 0.4,
  },

  blocks: {
    generalPopulation: { label: 'General Population', C: 2, S: 5, Q: 3, D: 8 },
    generalScientists: { label: 'General Scientists', C: 5, S: 5, Q: 5, D: 5 },
    relevantExperts: { label: 'Relevant Experts', C: 8, S: 4, Q: 9, D: 3 },
    underrepGeneralScientists: {
      label: 'Underrepresented General Scientists',
      C: 6,
      S: 4,
      Q: 5,
      D: 9,
      tooltip: UNDERREP_TOOLTIP,
    },
    underrepRelevantExperts: {
      label: 'Underrepresented Relevant Experts',
      C: 9,
      S: 3,
      Q: 9,
      D: 9,
      tooltip: UNDERREP_TOOLTIP,
    },
  } satisfies Record<ReviewerType, BlockStats>,

  /** How 1–10 stats become simulation parameters. */
  mapping: {
    dollarsPerCostPoint: 20, // costPerProposal = C × this
    weeksPerSpeedPoint: 0.5, // baseWeeks = (11 − S) × this
    stageTimeFixedShare: 0.5, // stage time = baseWeeks × (fixed + (1 − fixed) × reviewed / basePerYear)
    maxNoiseSD: 0.3, // noiseSD = maxNoiseSD × (11 − Q) / 10
    maxBias: 0.15, // b = maxBias × (10 − D) / 9
    blindSpotSD: 0.08, // shared per-type, per-proposal error
  },

  defaults: {
    acceptCut: 0.65,
    rejectCut: 0.45,
    grantSlots: 8,
  },

  display: {
    /** Speed display: S = clamp(round(10 − (weeks − speedOffsetWeeks) / weeksPerSpeedPoint)). */
    speedOffsetWeeks: 2,
    weeksPerDisplayPoint: 2,
  },

  /** Edit Scheme controls. */
  editor: {
    defaultK: 10,
    kMin: 1,
    kMax: 200,
    kStep: 1,
    minGrantSlots: 1,
    maxGrantSlots: 20,
  },

  budget: {
    // Set from a sweep of all 1–2 block chain schemes: $10k/yr affords the default scheme
    // (tenable) or a clever triage scheme (Q≈7.5, D≈9); "strong" (Q≥8) needs ~$14–20k, so
    // it takes saving up. Starting balance leaves room for one scenario cost ($2–4k).
    startingBudget: 12_000,
    yearlyIncome: 10_000,
  },

  trust: {
    driftPerQualityPoint: 0.3,
    driftPerDiversityPoint: 0.3,
    maxDrift: 3,
  },

  forecast: {
    runs: 20,
    baseSeed: 1000,
  },

  limbo: {
    maxResubmissions: 2,
    improvement: 0.05,
    dropOutElite: 0.2,
    dropOutNonElite: 0.35,
  },

  /** Run length and the opening mood. */
  game: {
    totalYears: 10,
    startingTrust: 70,
  },

  /** Hub cost estimate: a few seeded runs, kept small so the reducer stays fast. */
  estimate: {
    runs: 3,
    baseSeed: 500,
  },

  /** Each mission sets what the final grade weighs (1–3 pips, shown on the mission card). */
  missions: {
    fastCheap: {
      numeral: 'I.',
      title: 'Fast & cheap',
      description: 'Decide quickly and keep review costs low, so more money reaches research.',
      weights: { speed: 3, cost: 3, quality: 1, diversity: 1, trust: 1 },
    },
    reliable: {
      numeral: 'II.',
      title: 'Reliable',
      description: 'Avoid funding work that turns out to be wrong or useless.',
      weights: { speed: 1, cost: 1, quality: 3, diversity: 1, trust: 2 },
    },
    boldIdeas: {
      numeral: 'III.',
      title: 'Bold ideas',
      description: 'Take chances on risky, unusual proposals that experts might pass over.',
      weights: { speed: 1, cost: 1, quality: 1, diversity: 3, trust: 1 },
    },
    fairInclusive: {
      numeral: 'IV.',
      title: 'Fair & inclusive',
      description: 'Spread funding widely, so the people who get funded look like the people who applied, and keep the public on side.',
      weights: { speed: 1, cost: 1, quality: 1, diversity: 2, trust: 3 },
    },
  },

  /** How yearly records become a 0–100 score and a letter. */
  grade: {
    /** Speed score: 1 at bestWeeks or faster, 0 at worstWeeks or slower. */
    bestWeeks: 4,
    worstWeeks: 30,
    /** Cost score: 1 at bestCost or cheaper, 0 at worstCost or dearer (dollars a year). */
    bestCost: 2_000,
    worstCost: 16_000,
    /** A foundation that closed can't score above this (a "D"). */
    lostMaxScore: 45,
    /** Minimum score for each letter, best first. Below the last is an F. */
    letters: [
      [88, 'A+'],
      [82, 'A'],
      [77, 'A-'],
      [72, 'B+'],
      [67, 'B'],
      [63, 'B-'],
      [59, 'C+'],
      [55, 'C'],
      [51, 'C-'],
      [47, 'D+'],
      [43, 'D'],
      [39, 'D-'],
    ] as readonly (readonly [number, string])[],
    /** Rank names: minimum score, best first. */
    ranks: [
      [77, 'Trusted Institution'],
      [63, 'Respected Funder'],
      [51, 'Steady Hand'],
      [0, 'Cautionary Tale'],
    ] as readonly (readonly [number, string])[],
    lostRank: 'Closed Foundation',
  },

  /** Numbers for the hand-written story scenarios (src/content/scenarios.ts). */
  story: {
    eliteExpose: {
      redesignCost: 4_000,
      /** Trust change on the spot. */
      redesignTrustNow: -2,
      /** Delayed trust changes, as [years later, change]. */
      redesignLater: [[1, 4], [2, 4]] as readonly (readonly [number, number])[],
      silenceTrustNow: 0,
      silenceLater: [[1, -4], [2, -6]] as readonly (readonly [number, number])[],
      /**
       * Fires (once, from its year on) when elite schools took at least this share of the grants
       * over the last `triggerYears` years. They send ~40% of applications, so 0.5 means a clear skew.
       * The narrow default scheme averages ~62%; swapping in underrepresented experts brings it to ~43%.
       */
      triggerEliteShare: 0.5,
      triggerYears: 2,
    },
  },

  scenarios: {
    stuckBacklog: 60,
    stuckLongestWait: 2,
    stuckLotteryCost: 3_000,
    stuckLotteryFunded: 3,
    stuckPromisePenalty: -8,
    exodusNonEliteDropouts: 15,
    exodusFastTrackCost: 2_000,
    exodusFastTrackDropOut: 0.25,
    exodusFastTrackYears: 2,
    exodusSilenceMultiplier: 0.8,
    appsDownBacklog: 40,
    appsDownYears: 2,
    appsDownMultiplier: 0.85,
    successMinQuality: 0.8,
  },
} as const;

export type SchemeConfig = typeof schemeConfig;
