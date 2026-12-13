/**
 * Good news: stories a fund earns by doing well, each with money attached. Both choices pay; the
 * question is what to do with success. Like the exposé, each comes from what really happened in the game.
 */
import { schemeConfig } from '../sim/config';
import type { WorldState, YearRecord } from '../sim/world';
import type { StoryScenario } from './scenarios';

const G = schemeConfig.story.goodNews;

/** Average over the last two years, or 0 before there are two. */
function average(w: WorldState, stat: (y: YearRecord) => number): number {
  const recent = w.history.slice(-G.overYears);
  return recent.length < G.overYears ? 0 : recent.reduce((sum, y) => sum + stat(y), 0) / recent.length;
}
const quality = (w: WorldState) => average(w, (y) => y.quality);
const diversity = (w: WorldState) => average(w, (y) => y.diversity);

const WINNERS = {
  headline: '“This fund keeps picking winners”',
  dek: 'Its grants have been some of the best around for two years running.',
  prompt: 'A donor wants to reward you, and will pay more if you promise in an advert that your method always finds the best science.',
};
const OPEN_DOORS = {
  headline: 'Fund wins a prize for opening its doors',
  dek: 'Applicants from outside the elite schools say they finally have a fair chance.',
  prompt: 'The prize money comes with no conditions.',
};

export const GOOD_NEWS: StoryScenario[] = [
  {
    id: 'pickingWinners',
    good: true,
    year: G.firstYear,
    trigger: (w) => quality(w) >= G.winnersQuality && diversity(w) >= G.winnersDiversity,
    live: (w) => ({
      ...WINNERS,
      dek: `Its grants scored ${quality(w).toFixed(1)} out of 10 for quality over the last two years.`,
      chart: null,
    }),
    ...WINNERS,
    answers: 0,
    choices: [
      { label: 'Share your misses too', description: 'Take a smaller gift, and publish the excellent proposals you turned down.' },
      { label: 'Star in the advert', description: 'Promise that your method always finds the best science.' },
    ],
    costs: [-3_000, -5_000],
    trustNow: [0, 2],
    trustLater: [[[1, 3]], [[1, -4]]],
    ideas: ['pipelinePromise', null],
    effects: [[], []],
  },
  {
    id: 'openDoors',
    good: true,
    bothAnswer: true,
    year: G.firstYear,
    trigger: (w) => diversity(w) >= G.openDoorsDiversity,
    live: (w) => ({
      ...OPEN_DOORS,
      dek: `${Math.round((1 - average(w, (y) => y.fundedEliteShare)) * 100)}% of its grants in the last two years went to people outside the five elite schools.`,
      chart: null,
    }),
    ...OPEN_DOORS,
    answers: 1,
    choices: [
      { label: 'Bank the prize', description: 'Add all of it to your budget.' },
      { label: 'Spend half on outreach', description: 'More people from outside the elite schools apply for the next two years.' },
    ],
    costs: [-4_000, -2_000],
    trustNow: [0, 0],
    trustLater: [[], []],
    ideas: [null, 'prestigeNotExpertise'],
    effects: [[], [{ kind: 'applicants', nonElite: 1.15, years: 2 }]],
  },
  {
    id: 'keptWord',
    good: true,
    bothAnswer: true,
    year: G.firstYear,
    trigger: (_, promisesKept) => promisesKept >= G.promisesKept,
    headline: '“The fund did what it said it would”',
    dek: 'A watchdog went back over the promises you made after bad news, and found you had kept them.',
    prompt: 'Lawmakers want to reward you with a bonus.',
    answers: 1,
    choices: [
      { label: 'Take the full bonus', description: 'Add all of it to your budget.' },
      { label: 'Take less, and invite an outside check', description: 'The rest pays someone outside the fund to check your promises and publish what they find.' },
    ],
    costs: [-5_000, -3_000],
    trustNow: [0, 0],
    trustLater: [[], [[1, 3]]],
    ideas: [null, 'sharedStandards'],
    effects: [[], []],
  },
];
