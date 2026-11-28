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
