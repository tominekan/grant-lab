/**
 * The yearly scenarios: one is drawn each year (in a seeded order) unless a triggered one takes
 * its place. Plain language only: no author names or citations. Each teaches one idea card.
 *
 * `answers` is the choice that actually responds to the criticism. It is A in about half of them
 * and B in the rest, so players can't learn "always pick A".
 */
import type { StoryScenario } from './scenarios';

const later = (...pairs: [number, number][]) => pairs;

export const YEAR_SCENARIOS: StoryScenario[] = [
  {
    id: 'budgetCut',
    year: 2,
    answers: 1,
    headline: 'Lawmakers threaten to cut the fund: “What has basic research ever paid back?”',
    dek: 'A budget committee wants proof that every grant leads to cures, jobs or inventions.',
    prompt: 'The committee is setting your budget for the next two years.',
    choices: [
      { label: 'Promise it always pays off', description: 'Tell them every grant leads to cures and jobs, sooner or later.' },
      { label: 'Admit you can’t promise that', description: 'Show what your grants have really done, and accept a smaller budget for two years.' },
    ],
    costs: [0, 0],
    trustNow: [2, 0],
    trustLater: [later([2, -5]), later([1, 3], [2, 2])],
    ideas: [null, 'pipelinePromise'],
    effects: [[], [{ kind: 'income', delta: -3_000, years: 2 }]],
    outcomes: [
      {
        stamp: { text: 'FUNDED', tone: 'orange' },
        headline: 'Fund vows basic research “always pays off”; committee backs down',
        explanation:
          'Nobody has shown that basic research always pays off later. It worked today, but someone will check your record against the promise.',
      },
      {
        stamp: { text: 'CUT', tone: 'navy' },
        headline: 'Fund admits research doesn’t always pay off, takes a cut',
        explanation:
          'Some research pays off, much does not, and nobody can tell in advance which. You get $3k less a year for two years, and people have a reason to believe your next answer.',
      },
    ],
  },
  {
    id: 'donor',
    year: 2,
    answers: 1,
    headline: 'Billionaire offers the fund $6k, with one condition',
    dek: 'The gift comes with a rule: only experts from the five elite universities may judge proposals.',
    prompt: 'Every reviewer block would become Relevant Experts. They cost too much to read everything, so a random draw would decide which applications get read.',
    choices: [
      { label: 'Take the money', description: 'Accept $6k on those terms.' },
      { label: 'Turn it down, and say why', description: 'Good judges come from many places, not only five schools.' },
    ],
    costs: [-6_000, 0],
    trustNow: [1, 1],
    trustLater: [later([1, -3], [2, -3]), later([1, 2])],
    ideas: [null, 'prestigeNotExpertise'],
    effects: [[{ kind: 'scheme', change: 'expertsOnly' }], []],
    outcomes: [
      {
        stamp: { text: 'GIFT ACCEPTED', tone: 'orange' },
        headline: 'Fund takes $6k gift, hands judging to five universities',
        explanation:
          'Reviewers from the same few schools share the same blind spots, so fewer people can now challenge a weak idea or spot a strong one.',
      },
      {
        stamp: { text: 'DECLINED', tone: 'navy' },
        headline: 'Fund turns down $6k: “Prestige isn’t expertise”',
        explanation:
          'Where a reviewer works is not the same as what they know. Saying so cost you a gift and earned you some respect.',
      },
    ],
  },
  {
    id: 'splitPanel',
    year: 1,
    answers: 0,
    headline: 'Fund’s reviewers split down the middle on a famous sleep study',
    dek: 'Half say the results are solid. Half say the study was too small to tell.',
    prompt: 'Reporters want to know what the fund thinks. The minutes of the meeting exist either way.',
    choices: [
      { label: 'Publish the split', description: 'Share both sides and the evidence each relies on.' },
      { label: 'Announce a united verdict', description: 'Say your reviewers agree. It sounds more confident.' },
    ],
    costs: [0, 0],
    trustNow: [-1, 2],
    trustLater: [later([1, 4]), later([1, -6])],
    ideas: ['disagreementNotFailure', null],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'PUBLISHED', tone: 'navy' },
        headline: 'Fund publishes reviewers’ split on sleep study, with both sides’ evidence',
        explanation:
          'Some readers wanted a clear answer. What they got was a look at how scientists test each other’s claims.',
      },
      {
        stamp: { text: 'UNANIMOUS', tone: 'orange' },
        headline: 'Fund: reviewers “fully agree” on sleep study',
        explanation:
          'The minutes say otherwise, and minutes have a way of getting out. Then the story will be about what else you have smoothed over.',
      },
    ],
  },
  {
    id: 'tieBreaker',
    year: 1,
    answers: 1,
    headline: 'Rejected scientist sues the fund after missing a grant by 0.01 points',
    dek: 'Her lawyer says a score that close is a coin toss dressed up as a judgment.',
    prompt: 'Your scores can tell a great proposal from a poor one, but not two good ones a hundredth of a point apart.',
    choices: [
      { label: 'Defend the ranking', description: 'Your scores are careful. The highest score wins.' },
      { label: 'Draw lots for the last step', description: 'Every line into Funded becomes a Lottery among proposals over the bar.' },
    ],
    costs: [0, 0],
    trustNow: [0, -1],
    trustLater: [later([1, -4]), later([1, 3])],
    ideas: [null, 'fairLottery'],
    effects: [[], [{ kind: 'scheme', change: 'lotteryFinalPick' }]],
    outcomes: [
      {
        stamp: { text: 'DEFENDED', tone: 'orange' },
        headline: 'Fund insists its scores are precise to a hundredth of a point',
        explanation:
          'Under oath, your reviewers will have to say how sure they are that 0.71 beats 0.70. The honest answer is: not very.',
      },
      {
        stamp: { text: 'BY LOT', tone: 'navy' },
        headline: 'Fund will draw lots among proposals that clear its quality bar',
        explanation:
          'The draw also spreads grants beyond the people reviewers already favour. Your quality bar matters more now: it decides who gets a ticket.',
      },
    ],
  },
  {
    id: 'falseAlarm',
    year: 2,
    answers: 0,
    headline: 'Food scare was a false alarm, and the fund paid for the study',
    dek: 'A grant-funded study warned about a common sweetener. Larger studies found no harm.',
    prompt: 'A strict quality bar misses real dangers. A loose one raises false alarms. People are asking why you set yours where you did.',
    choices: [
      { label: 'Explain the trade-off you chose', description: 'Say which mistakes your bar risks, and why you chose to risk them.' },
      { label: 'Say the numbers decided', description: 'Science is objective. Values had nothing to do with it.' },
    ],
    costs: [0, 0],
    trustNow: [-1, 1],
    trustLater: [later([1, 3], [2, 1]), later([1, -4])],
    ideas: ['valuesInScience', null],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'EXPLAINED', tone: 'navy' },
        headline: 'Fund: “We would rather raise a false alarm than miss a real danger”',
        explanation:
          'Saying which mistake you chose to risk, and why, lets people judge that choice for themselves.',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        headline: 'Fund says sweetener scare was “purely a matter of data”',
        explanation:
          'The data did not set the bar. People did, and critics will point that out.',
      },
    ],
  },
  {
    id: 'dualUse',
    year: 3,
    answers: 0,
    headline: 'Experts warn a fund-backed virus study could be misused',
    dek: 'The lab says it only wants to understand how viruses jump between species.',
    prompt: 'The work is “pure” science, but it could also show someone how to make a virus more dangerous.',
    choices: [
      { label: 'Pause it and add a risk check', description: 'Hold the paper, and ask every future grant what harm it could do.' },
      { label: 'It isn’t our job', description: 'You fund knowledge. What others do with it is up to them.' },
    ],
    costs: [2_000, 0],
    trustNow: [-1, 1],
    trustLater: [later([1, 4]), later([1, -5], [2, -2])],
    ideas: ['freedomWithResponsibility', null],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'PAUSED', tone: 'navy' },
        headline: 'Fund pauses virus paper, adds risk check to every grant',
        explanation:
          'The scientists grumbled. The public noticed that you took the risk seriously.',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        headline: 'Fund on virus study: “Not our job to police science”',
        explanation:
          'A funder that saw a danger coming and chose not to look will be asked why every time the work is mentioned.',
      },
    ],
  },
  {
    id: 'changeMind',
    year: 1,
    answers: 0,
    headline: '“What would it take to change your mind?” Radio host puts the fund on the spot',
    dek: 'Callers want to know whether the fund’s way of choosing grants could ever be wrong.',
    prompt: 'You are live on air.',
    choices: [
      { label: 'Name what would change it', description: 'Commit to publishing the numbers that would tell you your scheme is failing.' },
      { label: 'Trust the experts', description: 'Your reviewers are the best there are. The process works.' },
    ],
    costs: [0, 0],
    trustNow: [0, 1],
    trustLater: [later([1, 3]), later([1, -3])],
    ideas: ['whatWouldChangeMind', null],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'ON THE RECORD', tone: 'navy' },
        headline: 'Fund head: “If our grants keep going to the same five schools, we’ll change how we choose”',
        explanation:
          'Naming the evidence, and publishing the numbers, turns “trust us” into something people can check.',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        headline: 'Fund head: “Our experts know best”',
        explanation:
          'Some listeners liked the confidence. Others heard that nothing could ever show the fund it was wrong.',
      },
    ],
  },
  {
    id: 'honestBroker',
    year: 3,
    answers: 1,
    headline: 'Senator asks the fund to say the science demands her water bill',
    dek: 'Fund-backed studies found farm runoff in drinking water. The bill would ban one fertiliser.',
    prompt: 'The studies are real, but a ban, a tax and cleaner treatment plants would all reduce runoff, at different costs to different people.',
    choices: [
      { label: 'Back the bill', description: 'Say the science is clear. Her allies will remember it.' },
      { label: 'Lay out the options', description: 'Explain what each option would do, and leave the choice to voters.' },
    ],
    costs: [0, 0],
    trustNow: [2, 0],
    trustLater: [later([1, -5]), later([1, 3])],
    ideas: [null, 'honestBroker'],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'ENDORSED', tone: 'orange' },
        headline: 'Fund: “The science demands the fertiliser ban”',
        explanation:
          'Half the country cheered. The other half now sees the fund as one side of a political fight, and will doubt your next finding.',
      },
      {
        stamp: { text: 'OPTIONS', tone: 'navy' },
        headline: 'Fund sets out three ways to clean the water, and what each would cost',
        explanation:
          'Science can say what each option would do. It can’t say which costs are worth paying. That is for the public to decide.',
      },
    ],
  },
  {
    id: 'localKnowledge',
    year: 3,
    answers: 0,
    headline: 'Fishing town says the fund’s scientists took what they knew and left',
    dek: 'Fishers helped map where the cod spawn. Their names appear nowhere in the paper.',
    prompt: 'The scientists used generations of local knowledge on their own terms, then moved on. A follow-up study is planned.',
    choices: [
      { label: 'Share credit and a say', description: 'Name the fishers as partners and let them shape the next study.' },
      { label: 'Thank them in print', description: 'Add a warm line to the acknowledgements.' },
    ],
    costs: [2_000, 0],
    trustNow: [-1, 0],
    trustLater: [later([1, 4]), later([1, -4])],
    ideas: ['takingOnlyUseful', null],
    effects: [[{ kind: 'applicants', nonElite: 1.15, years: 2 }], []],
    outcomes: [
      {
        stamp: { text: 'PARTNERS', tone: 'navy' },
        headline: 'Fund names fishers as partners, gives town a say in next study',
        explanation:
          'It cost time and money. It also reached people who never thought the fund was for them, so expect more applications from outside the elite schools.',
      },
      {
        stamp: { text: 'THANKED', tone: 'orange' },
        headline: 'Fund thanks fishers “for their help”',
        explanation:
          'A thank-you doesn’t change who chose what to study or who gets the credit. The town noticed.',
      },
    ],
  },
  {
    id: 'publicVote',
    year: 4,
    answers: 1,
    headline: 'Citizens’ panel: “We comment on the finalists. Nobody reads it.”',
    dek: 'Each year the panel writes about the proposals closest to a grant. Not one comment has changed a decision.',
    prompt: 'The panel is threatening to quit.',
    choices: [
      { label: 'Keep them as advisers', description: 'Thank them warmly. Their comments are always welcome.' },
      { label: 'Give them a real vote', description: 'Add a General Population block that scores the finalists before Funded. It adds to your yearly cost.' },
    ],
    costs: [0, 0],
    trustNow: [1, -1],
    trustLater: [later([1, -4]), later([1, 4])],
    ideas: [null, 'voiceWithoutVote'],
    effects: [[], [{ kind: 'scheme', change: 'publicVote' }]],
    outcomes: [
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        headline: 'Fund thanks citizens’ panel, changes nothing',
        explanation:
          'Being asked and then ignored is worse than not being asked. Panel members will tell their neighbours.',
      },
      {
        stamp: { text: 'A REAL VOTE', tone: 'navy' },
        headline: 'Citizens get a vote on which grants the fund makes',
        explanation:
          'The panel’s scores now count before the final pick. Watch what happens to quality and diversity next year.',
      },
    ],
  },
  {
    id: 'sharedStandards',
    year: 2,
    answers: 0,
    headline: '“The fund is rigged,” say online critics. Reviewers call them cranks.',
    dek: 'A popular blog claims the fund’s grants go to friends of friends.',
    prompt: 'The post has been shared thousands of times. Nobody has said what evidence would settle it.',
    choices: [
      { label: 'Agree on a test, then check together', description: 'Settle with the critics what evidence would count, then look at it in public.' },
      { label: 'Dismiss them', description: 'They aren’t scientists. You don’t owe them an answer.' },
    ],
    costs: [1_000, 0],
    trustNow: [0, 1],
    trustLater: [later([1, 3], [2, 1]), later([1, -4])],
    ideas: ['sharedStandards', null],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'CHECKED', tone: 'navy' },
        headline: 'Fund and its critics agree on a test, and publish the results together',
        explanation:
          'Agreeing on the rules first turned a shouting match into an inquiry, and some critics into allies.',
      },
      {
        stamp: { text: 'DISMISSED', tone: 'orange' },
        headline: 'Fund dismisses critics as “not real scientists”',
        explanation:
          'Brushing off criticism because of who makes it tells everyone that the fund can’t be questioned. The claim is still unanswered.',
      },
    ],
  },
  {
    id: 'consensus',
    year: 4,
    answers: 1,
    headline: 'Officials want to know: are microplastics making us sick?',
    dek: 'Fund-backed teams disagree. There is no scientific consensus yet.',
    prompt: 'New rules are due this spring, with or without the fund’s input.',
    choices: [
      { label: 'Wait for a consensus', description: 'Say nothing until the scientists agree.' },
      { label: 'Report what is known so far', description: 'Share the evidence, the open questions, and how they are being tested.' },
    ],
    costs: [0, 0],
    trustNow: [0, 0],
    trustLater: [later([1, -4]), later([1, 3])],
    ideas: [null, 'consensusNotOnlySignal'],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'NO COMMENT', tone: 'orange' },
        headline: 'Microplastics rules set without fund’s research',
        explanation:
          'The decision got made anyway, with less of the evidence on the table.',
      },
      {
        stamp: { text: 'REPORTED', tone: 'navy' },
        headline: 'Fund reports what scientists know and don’t know about microplastics',
        explanation:
          'What scientists are testing, and what would settle it, helps people decide now.',
      },
    ],
  },
  {
    id: 'auditError',
    year: 2,
    answers: 1,
    headline: 'Audit finds a mix-up: three grants went to the wrong proposals',
    dek: 'A spreadsheet error swapped scores between applicants. Nobody outside the fund knows yet.',
    prompt: 'The applicants who should have won have no idea.',
    choices: [
      { label: 'Fix it quietly', description: 'Correct the spreadsheet. No need to make news of it.' },
      { label: 'Own it and fix it in public', description: 'Fund the three that should have won, and publish what changed.' },
    ],
    costs: [0, 3_000],
    trustNow: [0, -2],
    trustLater: [later([1, -5]), later([1, 3], [2, 3])],
    ideas: [null, 'trustByResponding'],
    effects: [[], []],
    outcomes: [
      {
        stamp: { text: 'FILED', tone: 'orange' },
        headline: 'Fund says its review “ran smoothly” this year',
        explanation:
          'They still don’t know. But audits get read, and staff talk.',
      },
      {
        stamp: { text: 'CORRECTED', tone: 'navy' },
        headline: 'Fund admits scoring error, funds the three it wrongly turned down',
        explanation:
          'It cost you something now. It also gives people a reason to believe you when you say things went right.',
      },
    ],
  },
  {
    id: 'flatNo',
    year: 2,
    answers: 0,
    headline: 'Rejected in one line: “Nobody told us what was wrong”',
    dek: 'Almost everyone who applies to the fund gets the same form letter back.',
    prompt: 'Your reviewers wrote comments on every proposal they read. Applicants never see them.',
    choices: [
      { label: 'Send the reviewers’ comments', description: 'Tell applicants what was weak, and invite them to apply again.' },
      { label: 'Keep the form letter', description: 'It’s quick, and nobody can argue with it.' },
    ],
    costs: [1_000, 0],
    trustNow: [0, 1],
    trustLater: [later([1, 3], [2, 1]), later([1, -4])],
    ideas: ['feedbackBeatsFlatNo', null],
    effects: [[{ kind: 'applicants', nonElite: 1.1, years: 2 }], []],
    outcomes: [
      {
        stamp: { text: 'EXPLAINED', tone: 'navy' },
        headline: 'Fund starts telling applicants why they were turned down',
        explanation:
          'Comments help most outside the elite schools, where there may be no colleague down the hall who knows how to win a grant. Expect more of those applicants next year.',
      },
      {
        stamp: { text: 'FORM LETTER', tone: 'orange' },
        headline: 'Fund: “We are unable to comment on individual applications”',
        explanation:
          'People who never learn why they lost start to guess, and the guesses are rarely kind.',
      },
    ],
  },
];
