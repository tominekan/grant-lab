/**
 * Scenario copy: the hand-written story scenarios, plus the player-facing text for the limbo
 * scenarios (their rules live in src/game/limboScenarios.ts). Plain language only: no author
 * names or citations. Every number comes from src/sim/config.ts.
 */
import { schemeConfig } from '../sim/config';
import type { LimboScenarioId } from '../game/limboScenarios';
import type { ChartSpec } from '../game/views';
import type { WorldState } from '../sim/world';
import type { SchemeChange } from '../game/schemeChanges';
import type { IdeaId } from './ideas';
import { YEAR_SCENARIOS } from './yearScenarios';

const E = schemeConfig.story.eliteExpose;
const L = schemeConfig.scenarios;

export interface OutcomeText {
  stamp: { text: string; tone: 'navy' | 'orange' };
  /** Short sentence over the stamp, e.g. "The redesign holds up." */
  title: string;
  /** The Daily Ledger, next morning. */
  headline: string;
  /** Teaches the idea without lecturing. */
  explanation: string;
  /** Added to "Next up: Year N." */
  nextNote?: string;
  /** Tone of the news item this outcome adds to the Newsroom. */
  newsTone: 'good' | 'bad' | 'neutral';
}

export interface ChoiceText {
  label: string;
  description: string;
}

/** What the player reads before choosing. */
export interface ScenarioText {
  section: string;
  headline: string;
  dek: string;
  kicker: string;
  prompt: string;
  /** A vague hint on the hub the year before. */
  teaser: string;
  choices: [ChoiceText, ChoiceText];
  outcomes: [OutcomeText, OutcomeText];
}

/** What a choice does besides money, trust and ideas. Income and applicant changes start next year. */
export type ChoiceEffect =
  | { kind: 'scheme'; change: SchemeChange }
  | { kind: 'income'; delta: number; years: number }
  | { kind: 'applicants'; nonElite: number; years: number };

/** The parts of the clipping that come from the simulation's own numbers. */
export interface LiveClipping {
  headline: string;
  dek: string;
  prompt: string;
  chart: ChartSpec | null;
}

export interface StoryScenario extends ScenarioText {
  id: string;
  /** The earliest year it can fire. Each scenario fires at most once. */
  year: number;
  /**
   * Whether the simulation's history makes this story true. Scenarios with a trigger come first
   * when it holds; the others are drawn in a seeded order.
   */
  trigger?: (world: WorldState) => boolean;
  /** Headline, dek, prompt and chart built from the world, so the story matches what happened. */
  live?: (world: WorldState) => LiveClipping;
  /** The choice that really responds (0 = A, 1 = B). Used by balance tests and automated players. */
  answers: 0 | 1;
  /** Money the choices cost, in dollars: [A, B]. Negative is money received. */
  costs: [number, number];
  /** Trust change on the spot: [A, B]. */
  trustNow: [number, number];
  /** Delayed trust changes as [years later, change]: [A, B]. */
  trustLater: [readonly (readonly [number, number])[], readonly (readonly [number, number])[]];
  /** Idea unlocked by each choice. */
  ideas: [IdeaId | null, IdeaId | null];
  /** Anything else each choice does. */
  effects: [ChoiceEffect[], ChoiceEffect[]];
}

export const STORY_SCENARIOS: StoryScenario[] = [
  {
    id: 'eliteExpose',
    year: 3,
    trigger: (w) => {
      const r = recentEliteShares(w);
      return r !== null && r.grants >= E.triggerEliteShare;
    },
    live: (w) => {
      const r = recentEliteShares(w) ?? { grants: 0, applications: 0 };
      const grants = Math.round(r.grants * 100);
      const applications = Math.round(r.applications * 100);
      return {
        headline: `Five universities took ${grants}% of the Open Science Fund’s grants`,
        dek: `They sent only ${applications}% of the applications. Critics say the fund’s reviewers favour people who look like themselves.`,
        prompt:
          'Nobody on your panel set out to favour anyone. But reviewers from the same few schools share the same habits and blind spots, and your scheme passes their judgment straight through to Funded. Reporters want a statement by Friday.',
        chart: {
          kind: 'bars',
          title: `FIVE ELITE SCHOOLS, LAST ${E.triggerYears} YEARS`,
          rows: [
            { label: 'Share of applications', value: r.applications, display: `${applications}%`, tone: 'ink' },
            { label: 'Share of grants', value: r.grants, display: `${grants}%`, tone: 'orange' },
          ],
        },
      };
    },
    section: 'SCIENCE · MONDAY',
    headline: 'Five universities took most of the Open Science Fund’s grants',
    dek: 'Critics say the fund’s reviewers favour people who look like themselves.',
    kicker: 'THE STORY IS EVERYWHERE',
    prompt: 'Reporters want a statement by Friday.',
    teaser: 'A reporter has been asking questions about who your panel funds.',
    choices: [
      {
        label: 'Redesign the process',
        description: 'Bring in reviewers from other schools and publish what went wrong.',
      },
      {
        label: 'Say nothing',
        description: 'Keep the scheme as it is. The news cycle will move on. Probably.',
      },
    ],
    costs: [E.redesignCost, 0],
    trustNow: [E.redesignTrustNow, E.silenceTrustNow],
    trustLater: [E.redesignLater, E.silenceLater],
    ideas: ['prestigeNotExpertise', null],
    answers: 0,
    effects: [[{ kind: 'scheme', change: 'swapInUnderrepresented' }], []],
    outcomes: [
      {
        stamp: { text: 'ACCEPTED', tone: 'navy' },
        title: 'The redesign holds up.',
        headline: 'Foundation admits its panel was too narrow, brings in outside reviewers',
        explanation:
          'Owning a mistake costs a little trust at first. But a system that changes when it is criticized, and says why, is one people have good reason to trust. Staying quiet might have kept the number up for a while without making your grants any better.',
        nextNote: 'Your new reviewers are in place.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'The story fades. The pattern does not.',
        headline: 'Fund declines to comment on elite-school grants',
        explanation:
          'Silence looks fine at first: the news cycle moves on and the number barely changes. But nothing about who reviews, or who gets funded, has changed. Reviewers from the same few schools share the same blind spots, so the same pattern shows up again next year, and people remember that you did not answer.',
        nextNote: 'Reporters have not forgotten.',
        newsTone: 'neutral',
      },
    ],
  },
  ...YEAR_SCENARIOS,
];

/**
 * Elite schools' share of the grants and of the applications over the last `triggerYears` years
 * (grants weighted by how many were funded). Null until there is enough history.
 */
export function recentEliteShares(world: WorldState): { grants: number; applications: number } | null {
  const recent = world.history.slice(-E.triggerYears);
  if (recent.length < E.triggerYears) return null;
  const funded = recent.reduce((n, r) => n + r.funded, 0);
  if (funded === 0) return null;
  const eliteFunded = recent.reduce((n, r) => n + r.fundedEliteShare * r.funded, 0);
  const pool = recent.reduce((n, r) => n + r.poolSize, 0);
  const elitePool = recent.reduce((n, r) => n + (1 - r.poolNonEliteShare) * r.poolSize, 0);
  return { grants: eliteFunded / funded, applications: pool > 0 ? elitePool / pool : 0 };
}

/** A number from 0 to 1 that depends only on the seed and the text. */
function draw(seed: number, id: string): number {
  let h = seed >>> 0;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x9e3779b1) >>> 0;
  return (Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0) / 2 ** 32;
}

/**
 * The story scenario for this year, if any: due, not fired yet and, for triggered stories, true to the
 * history. A triggered story comes first; otherwise each game draws the rest in its own order.
 */
export function storyScenarioFor(
  world: WorldState,
  fired: Partial<Record<string, number>>,
  seed = 0,
): StoryScenario | undefined {
  const due = STORY_SCENARIOS.filter((s) => s.year <= world.year && !fired[s.id] && (s.trigger?.(world) ?? true));
  return due.find((s) => s.trigger) ?? due.sort((a, b) => draw(seed, a.id) - draw(seed, b.id))[0];
}

export const storyScenarioById = (id: string): StoryScenario | undefined => STORY_SCENARIOS.find((s) => s.id === id);

/** Player-facing text for the triggered (limbo) scenarios. Headlines and clippings live with their rules. */
export const LIMBO_TEXT: Record<LimboScenarioId, ScenarioText> = {
  stuckInReview: {
    section: 'SCIENCE · TUESDAY',
    headline: '',
    dek: 'Applicants say they keep hearing “revise and resubmit,” and never “yes” or “no.”',
    kicker: 'THE WAITING ROOM IS FULL',
    prompt: `Proposals have been stuck in your scheme for years. You could clear the pile with a lottery for ${L.stuckLotteryFunded} grants, or promise faster reviews and hope the queue shrinks on its own.`,
    teaser: 'Applicants are grumbling about the wait.',
    choices: [
      {
        label: 'Clear the backlog by lottery',
        description: 'Draw a few grants at random from the waiting pile and let go of the rest.',
      },
      {
        label: 'Promise faster reviews',
        description: 'Announce a new target. It costs nothing to say.',
      },
    ],
    outcomes: [
      {
        stamp: { text: 'CLEARED', tone: 'navy' },
        title: 'The pile gets smaller.',
        headline: 'Fund admits review backlog, clears it with a public lottery',
        explanation:
          'When good proposals cannot be reliably ranked, a random draw among those that clear the bar is an honest way to decide. Some people still lose out, and the press says so. But you named the problem and did something about it, and that is how trust gets earned back.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'A promise is on the record.',
        headline: 'Fund pledges faster reviews',
        explanation:
          'A promise nobody can check feels good for a week. If the queue is just as long next year, the promise becomes the story. Input and answers that never change anything are only a gesture.',
        nextNote: 'Reporters will check the queue.',
        newsTone: 'neutral',
      },
    ],
  },
  earlyCareerExodus: {
    section: 'SCIENCE · THURSDAY',
    headline: '',
    dek: 'Researchers from outside the top schools say they cannot afford to wait around for a decision.',
    kicker: 'THE PIPELINE IS LEAKING',
    prompt:
      'Applicants without a big institution behind them are giving up more often than the rest. You can fund a fast track for first-time applicants, or let the story pass.',
    teaser: 'Some of your applicants have stopped coming back.',
    choices: [
      {
        label: 'Give first-time applicants a fast track',
        description: 'Pay for quicker answers so fewer applicants give up while they wait.',
      },
      {
        label: 'Say nothing',
        description: 'Keep the process as it is. Fewer people from outside the top schools will apply.',
      },
    ],
    outcomes: [
      {
        stamp: { text: 'FAST TRACK', tone: 'navy' },
        title: 'Fewer people give up.',
        headline: 'Fund opens fast track for first-time applicants',
        explanation:
          'Waiting costs more for people with fewer resources. A fast track keeps them in the race for a couple of years. Reviewers cannot be diverse if the applicants who would make them so have already left.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'The applicants quietly go elsewhere.',
        headline: 'Fund silent as outsider applicants dwindle',
        explanation:
          'Nobody writes a headline about the people who never applied. Next year there will be fewer applicants from outside the top schools, and no panel, however diverse, can fix a pool that has already lost them.',
        newsTone: 'bad',
      },
    ],
  },
  applicationsDown: {
    section: 'SCIENCE · WEDNESDAY',
    headline: '',
    dek: 'Researchers say the process takes so long that applying is no longer worth it.',
    kicker: 'FEWER PEOPLE ARE APPLYING',
    prompt:
      'Two years of long waits have left a lot of proposals in limbo. You can scrap the “try again” loops and give each proposal a plain yes or no, or stay the course.',
    teaser: 'Fewer applications than usual have been arriving.',
    choices: [
      {
        label: 'Simplify and shorten the process',
        description: 'Remove every “Try again next year” line. Each proposal gets one decision per year.',
      },
      {
        label: 'Stay the course',
        description: 'Keep the scheme as it is. The applicants who are left are the patient ones.',
      },
    ],
    outcomes: [
      {
        stamp: { text: 'SIMPLIFIED', tone: 'navy' },
        title: 'Decisions come faster.',
        headline: 'Fund scraps its waiting list: “one clear answer a year”',
        explanation:
          'Feedback and second chances help, but only if the wait does not drive people away. Cutting the loops trades some second chances for faster, plainer answers.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'The applicant pool keeps shrinking.',
        headline: 'Fund shrugs as applications fall again',
        explanation:
          'A system that does not respond when people tell it something is wrong teaches them to stop telling it. Fewer applicants means fewer good ideas to choose from, and the public notices.',
        newsTone: 'bad',
      },
    ],
  },
  resubmissionSuccess: {
    section: 'SCIENCE · FRIDAY',
    headline: '',
    dek: 'A project the fund turned down twice was revised, resubmitted, and has now produced a major result.',
    kicker: 'A GOOD-NEWS STORY',
    prompt: 'Reporters have asked how it happened. You can explain how your feedback process works, or let the result speak for itself.',
    teaser: 'Something good seems to have come out of your waiting list.',
    choices: [
      {
        label: 'Publicize your feedback process',
        description: 'Tell the story of how a flat no became a better proposal.',
      },
      {
        label: 'Keep it quiet',
        description: 'Say little. The result speaks for itself.',
      },
    ],
    outcomes: [
      {
        stamp: { text: 'PUBLISHED', tone: 'navy' },
        title: 'The story spreads.',
        headline: 'Twice rejected, then a breakthrough: how the Fund’s feedback process works',
        explanation:
          'Telling applicants why, and letting them try again, can find good work that a single yes or no would miss. Explaining how it works shows people your process is something they can learn from.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'A good result, a quiet year.',
        headline: 'Quiet breakthrough from a twice-rejected project',
        explanation:
          'A good result still helps, but a story nobody tells teaches nobody anything. Telling applicants why, and letting them try again, can find good work a single yes or no would miss.',
        newsTone: 'good',
      },
    ],
  },
};
