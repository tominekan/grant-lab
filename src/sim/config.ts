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
}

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
    },
    underrepRelevantExperts: {
      label: 'Underrepresented Relevant Experts',
      C: 9,
      S: 3,
      Q: 9,
      D: 9,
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

  /** A reviewer block passes proposals whose average score is at least this, and turns down the rest. */
  passMark: 0.6,

  defaults: {
    grantSlots: 8,
  },

  display: {
    /** Speed display: S = clamp(round(10 − (weeks − speedOffsetWeeks) / weeksPerSpeedPoint)). */
    speedOffsetWeeks: 2,
    weeksPerDisplayPoint: 2,
  },

  /** The year-in-review screen. Both cut-offs are on a proposal's true quality, 0–1. */
  review: {
    /** With ~200 applicants, about as many clear this as there are grants to give. */
    excellent: 0.75,
    strong: 0.6,
    fair: 0.45,
    /** How many missed excellent proposals to list. */
    topMissed: 4,
  },

  /** What Few / Some / Many mean for a Best or Lottery line. Lines into Funded split the grant slots instead. */
  lineSizes: {
    /** Out of the Application pool: how many applications get read. */
    pool: { few: 25, some: 50, many: 100 },
    /** Between reviewers: how long the shortlist is, as a multiple of the grant slots. */
    shortlist: { few: 2, some: 4, many: 8 },
  },

  /** Edit Scheme controls. */
  editor: {
    minGrantSlots: 1,
    maxGrantSlots: 20,
  },

  budget: {
    // Income covers the starting scheme (~$10.6k: everyone gets read once, experts read a short
    // shortlist) and one or two promises from the news, but not all of them at once (~$17k). Any
    // lower, and some players can't afford to keep their promises whatever they cut. The starting
    // balance leaves room for one scenario cost ($2–4k).
    startingBudget: 15_000,
    yearlyIncome: 14_000,
  },

  trust: {
    driftPerQualityPoint: 0.3,
    driftPerDiversityPoint: 0.3,
    maxDrift: 3,
  },

  /** Run length and the opening mood. */
  game: {
    totalYears: 10,
    startingTrust: 70,
  },

  /** Yearly cost estimate on the hub and in the editor: a few seeded runs, kept small so it stays fast. */
  estimate: {
    runs: 3,
    baseSeed: 500,
  },

  /** How yearly records become a 0–100 score and a letter. */
  grade: {
    /** How much each stat counts toward the final grade (relative weights). */
    weights: { speed: 1, cost: 1, quality: 2, diversity: 2, trust: 2 },
    /** Speed score: 1 at bestWeeks or faster, 0 at worstWeeks or slower. */
    bestWeeks: 4,
    worstWeeks: 30,
    /** Cost score: 1 at bestCost or cheaper, 0 at worstCost or above (dollars a year). */
    bestCost: 4_000,
    worstCost: 20_000,
    /** A fund that closed can't score above this (a "D"). */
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
    lostRank: 'Shut Down',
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
       * The narrow default scheme averages ~56%; swapping in underrepresented experts brings it to ~45%.
       */
      triggerEliteShare: 0.5,
      triggerYears: 2,
    },
    /**
     * People remember a pattern: each dodge's delayed trust losses grow by this share for every
     * earlier dodge (the third dodge's losses are 1 + 2 × this times as large).
     */
    dodgeEscalation: 0.28,
    /** Stories earned by doing well (src/content/goodNews.ts). Each takes that year's news slot. */
    goodNews: {
      /** Early enough that there is still time to spend the reward. */
      firstYear: 3,
      lastYear: 7,
      /** At most this many a game, so the other stories still get told. */
      maxPerGame: 2,
      /** Quality and diversity are averages over this many years. */
      overYears: 2,
      winnersQuality: 7.5,
      winnersDiversity: 8.5,
      openDoorsDiversity: 9.3,
      /** Promises made by responding and kept to the end. */
      promisesKept: 2,
    },
    /** What some choices set the scheme's own controls to (src/game/schemeChanges.ts). */
    changes: {
      sureThingsGrants: 5,
      fewGrants: 4,
      manyGrants: 10,
    },
    /** A choice that changes the scheme is a promise to keep it that way (src/game/promises.ts). */
    promises: {
      /** How many years of reviews it covers. */
      years: 2,
      /**
       * Trust lost for breaking it: that year, then each year after. Always worse in total than never
       * having promised. Promises to a donor or politicians cost their money instead.
       */
      breakTrust: {
        expertsOnly: [],
        fewBigGrants: [],
        sureThings: [],
        lotteryFinalPick: [-7],
        publicVote: [-7],
        manySmallGrants: [-7],
        longerShortlist: [-7],
        fundSomeTurnedDown: [-7],
        outsideCheck: [-7],
        swapInUnderrepresented: [-6, -6],
      },
      /** Lawmakers who were promised sure things cut the budget: that year, then the next. */
      sureThingsCut: [-3_000, -3_000],
    },
  },
} as const;

export type SchemeConfig = typeof schemeConfig;
