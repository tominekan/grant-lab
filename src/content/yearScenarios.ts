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
    section: 'POLITICS · TUESDAY',
    headline: 'Lawmakers threaten to cut the fund: “What has basic research ever paid back?”',
    dek: 'A budget committee wants proof that every grant leads to cures, jobs or inventions.',
    kicker: 'YOUR FUNDING IS ON THE LINE',
    prompt:
      'You could promise that basic research always pays off in the end. It is what the committee wants to hear. Or you could admit that nobody can promise that, and show what your grants have really done. If the cut goes through, you may need a cheaper scheme.',
    teaser: 'A budget committee has asked to see you.',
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
        title: 'The money stays. So does the promise.',
        headline: 'Fund vows basic research “always pays off”; committee backs down',
        explanation:
          'The claim that curiosity-driven research always pays off later is a hopeful assumption, not something anyone has shown. It worked today. When someone checks your record against your promise, it will look different.',
        nextNote: 'The committee has kept your promise on file.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'CUT', tone: 'navy' },
        title: 'A smaller budget, and a straight answer.',
        headline: 'Fund admits research doesn’t always pay off, takes a cut',
        explanation:
          'You told the committee the truth: some research pays off, much does not, and nobody can tell in advance which is which. You have $3k a year less for two years. People who heard the answer now have a reason to believe your next one.',
        nextNote: 'Your yearly income is $3k lower for two years. Check that you can afford your scheme.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'donor',
    year: 2,
    answers: 1,
    section: 'MONEY · WEDNESDAY',
    headline: 'Billionaire offers the fund $6k, with one condition',
    dek: 'The gift comes with a rule: only experts from the five elite universities may judge proposals.',
    kicker: 'IT’S A LOT OF MONEY',
    prompt:
      'The donor says the best judges are at the best schools. Taking the money means every reviewer block becomes Relevant Experts from those schools. They cost too much to read everything, so a random draw would decide which applications get read. Turning it down means explaining why where a reviewer works is not the same as what they know.',
    teaser: 'A very rich donor has been in touch.',
    choices: [
      { label: 'Take the money', description: 'Accept $6k. Every reviewer becomes a Relevant Expert, and they read only some applications, drawn at random.' },
      { label: 'Turn it down, and say why', description: 'Explain that good judges come from many places, not only five schools.' },
    ],
    costs: [-6_000, 0],
    trustNow: [1, 1],
    trustLater: [later([1, -3], [2, -3]), later([1, 2])],
    ideas: [null, 'prestigeNotExpertise'],
    effects: [[{ kind: 'scheme', change: 'expertsOnly' }], []],
    outcomes: [
      {
        stamp: { text: 'GIFT ACCEPTED', tone: 'orange' },
        title: 'Richer, and narrower.',
        headline: 'Fund takes $6k gift, hands judging to five universities',
        explanation:
          'The money is real, and so is the cost. Reviewers from the same few schools share the same habits and blind spots. Fewer kinds of people can now challenge a weak idea or spot a strong one. You can change your scheme back, but the deal will be news if you do.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'DECLINED', tone: 'navy' },
        title: 'No gift, and a clear reason.',
        headline: 'Fund turns down $6k: “Prestige isn’t expertise”',
        explanation:
          'A panel judges better when people from different backgrounds can challenge each other, and when authority comes from knowing the subject, not from where someone works. Saying so out loud cost you a gift and earned you some respect.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'splitPanel',
    year: 1,
    answers: 0,
    section: 'HEALTH · MONDAY',
    headline: 'Fund’s reviewers split down the middle on a famous sleep study',
    dek: 'Half say the results are solid. Half say the study was too small to tell.',
    kicker: 'EVERYONE WANTS A VERDICT',
    prompt:
      'Reporters want to know what the fund thinks. You could publish the split and the reasons on each side, or announce that your reviewers agree. The minutes of the meeting exist either way.',
    teaser: 'Your reviewers had a heated meeting.',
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
        title: 'The public sees how science argues.',
        headline: 'Fund publishes reviewers’ split on sleep study, with both sides’ evidence',
        explanation:
          'Some readers wanted a clear answer and did not get one. But a split, reported with the evidence on each side, shows how scientists actually test each other’s claims. Disagreement is part of the process, not a sign it failed.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'UNANIMOUS', tone: 'orange' },
        title: 'A confident answer, for now.',
        headline: 'Fund: reviewers “fully agree” on sleep study',
        explanation:
          'A united front sounds strong. But the meeting minutes say otherwise, and minutes have a way of getting out. When they do, the story will not be about sleep any more. It will be about what else you have smoothed over.',
        nextNote: 'Someone kept a copy of the minutes.',
        newsTone: 'neutral',
      },
    ],
  },
  {
    id: 'tieBreaker',
    year: 1,
    answers: 1,
    section: 'COURTS · THURSDAY',
    headline: 'Rejected scientist sues the fund after missing a grant by 0.01 points',
    dek: 'Her lawyer says a score that close is a coin toss dressed up as a judgment.',
    kicker: 'THE CASE GOES TO COURT NEXT MONTH',
    prompt:
      'Your scores can tell a great proposal from a poor one. They can’t reliably tell apart two good ones a hundredth of a point apart. You could defend the ranking, or admit it and draw lots among the close calls.',
    teaser: 'A lawyer has written to the fund.',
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
        title: 'The ranking stands. The doubt doesn’t go away.',
        headline: 'Fund insists its scores are precise to a hundredth of a point',
        explanation:
          'Under oath, your reviewers will have to say how sure they are that 0.71 beats 0.70. The honest answer is: not very. Claiming more precision than you have is a promise you can’t keep.',
        nextNote: 'The trial starts next year.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'BY LOT', tone: 'navy' },
        title: 'Close calls are now decided by a fair draw.',
        headline: 'Fund will draw lots among proposals that clear its quality bar',
        explanation:
          'When good proposals can’t be reliably ranked, a random draw among those that clear a quality bar is the honest way to decide. It also spreads grants beyond the people reviewers already favour. Your quality bar now matters more: it decides who gets a ticket.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'falseAlarm',
    year: 2,
    answers: 0,
    section: 'FOOD · FRIDAY',
    headline: 'Food scare was a false alarm, and the fund paid for the study',
    dek: 'A grant-funded study warned about a common sweetener. Larger studies found no harm.',
    kicker: 'SHOPPERS THREW OUT THEIR CUPBOARDS',
    prompt:
      'Every quality bar risks one mistake or the other. A strict one misses real dangers; a loose one raises false alarms. Choosing which mistake is worse is a judgment about values, not just numbers. Do you explain that choice, or say the numbers decided?',
    teaser: 'A food study you funded is in the news.',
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
        title: 'You named the trade-off.',
        headline: 'Fund: “We would rather raise a false alarm than miss a real danger”',
        explanation:
          'Deciding what counts as good-enough evidence is always a choice about which mistakes matter most. Saying which mistake you chose to risk, and why, lets people judge that choice for themselves. Pretending there was no choice would not.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'The numbers take the blame.',
        headline: 'Fund says sweetener scare was “purely a matter of data”',
        explanation:
          'The data did not set the bar; people did. When critics point out the choice you made, “the numbers decided” will sound like an excuse. Values are part of the science whether or not anyone admits it.',
        newsTone: 'neutral',
      },
    ],
  },
  {
    id: 'dualUse',
    year: 3,
    answers: 0,
    section: 'SECURITY · MONDAY',
    headline: 'Experts warn a fund-backed virus study could be misused',
    dek: 'The lab says it only wants to understand how viruses jump between species.',
    kicker: 'THE PAPER IS DUE OUT NEXT MONTH',
    prompt:
      'The research is “pure” science, and it could also show someone how to make a virus more dangerous. You could pause it and add a check on risks for future grants, or say that how science is used is not your job.',
    teaser: 'Security experts have questions about one of your grants.',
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
        title: 'Slower, and safer.',
        headline: 'Fund pauses virus paper, adds risk check to every grant',
        explanation:
          'Researchers are responsible for the harms they can see coming, even in “pure” research. Freedom to explore does not mean freedom from thinking about what the work could do. The scientists grumbled; the public noticed you took it seriously.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'You funded knowledge. The rest is out of your hands.',
        headline: 'Fund on virus study: “Not our job to police science”',
        explanation:
          'The line between knowledge and its use is thinner than it sounds. A funder that could see a danger coming and chose not to look will be asked why, every time the work is mentioned.',
        nextNote: 'The paper comes out next year.',
        newsTone: 'bad',
      },
    ],
  },
  {
    id: 'changeMind',
    year: 1,
    answers: 0,
    section: 'RADIO · SUNDAY',
    headline: '“What would it take to change your mind?” Radio host puts the fund on the spot',
    dek: 'Callers want to know whether the fund’s way of choosing grants could ever be wrong.',
    kicker: 'YOU’RE LIVE ON AIR',
    prompt:
      'You could name the evidence that would make you change your scheme, and publish it every year. Or you could say your experts know best and leave it there.',
    teaser: 'A radio show wants you on air.',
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
        title: 'You said what would prove you wrong.',
        headline: 'Fund head: “If our grants keep going to the same five schools, we’ll change how we choose”',
        explanation:
          'A trustworthy expert can say what evidence would change their mind. Naming it, and publishing the numbers, turns “trust us” into something people can check.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'NOTED', tone: 'orange' },
        title: 'The answer sounded confident.',
        headline: 'Fund head: “Our experts know best”',
        explanation:
          'Listeners heard confidence, and some liked it. Others heard that nothing could ever show the fund it was wrong. An answer that can’t be tested asks people to take it on faith.',
        newsTone: 'neutral',
      },
    ],
  },
  {
    id: 'honestBroker',
    year: 3,
    answers: 1,
    section: 'POLITICS · WEDNESDAY',
    headline: 'Senator asks the fund to say the science demands her water bill',
    dek: 'Fund-backed studies found farm runoff in drinking water. The bill would ban one fertiliser.',
    kicker: 'HER ALLIES ARE OFFERING SUPPORT',
    prompt:
      'The studies are real, but they don’t pick a policy. A ban, a tax and cleaner treatment plants would all reduce runoff, at different costs to different people. Do you back her bill, or lay out the options?',
    teaser: 'A senator would like your support.',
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
        title: 'The bill’s supporters love you.',
        headline: 'Fund: “The science demands the fertiliser ban”',
        explanation:
          'Half the country cheered. The other half now sees the fund as one side of a political fight, and will doubt your next finding, however careful it is.',
        nextNote: 'The other party has noticed.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'OPTIONS', tone: 'navy' },
        title: 'You laid out the choices.',
        headline: 'Fund sets out three ways to clean the water, and what each would cost',
        explanation:
          'The science can say what each option would do. It can’t say which costs are worth paying; that is for the public to decide. Laying out the options instead of picking one keeps the fund useful to everyone.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'localKnowledge',
    year: 3,
    answers: 0,
    section: 'COASTS · SATURDAY',
    headline: 'Fishing town says the fund’s scientists took what they knew and left',
    dek: 'Fishers helped map where the cod spawn. Their names appear nowhere in the paper.',
    kicker: 'THE TOWN HALL WAS PACKED',
    prompt:
      'The study used generations of local knowledge, on the scientists’ terms, and then moved on. You could share credit and give the town a real say in the follow-up, or thank them in the acknowledgements.',
    teaser: 'A fishing town has written an angry letter.',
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
        title: 'The town is part of the work now.',
        headline: 'Fund names fishers as partners, gives town a say in next study',
        explanation:
          'Using a community’s knowledge only where it suits you, on your own terms, is taking, not including. Sharing credit and decisions costs time and money. It also brings in people who never thought the fund was for them: expect more applications from outside the usual places.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'THANKED', tone: 'orange' },
        title: 'A kind word in small print.',
        headline: 'Fund thanks fishers “for their help”',
        explanation:
          'A thank-you line doesn’t change who decided what to study or who gets the credit. The town noticed, and so did others who have been treated the same way.',
        newsTone: 'bad',
      },
    ],
  },
  {
    id: 'publicVote',
    year: 4,
    answers: 1,
    section: 'COMMUNITY · TUESDAY',
    headline: 'Citizens’ panel: “We comment on the finalists. Nobody reads it.”',
    dek: 'Each year the panel writes about the proposals closest to a grant. Not one comment has changed a decision.',
    kicker: 'THE PANEL IS THREATENING TO QUIT',
    prompt:
      'Input that can never change an outcome is only a gesture. You could keep the panel as advisers with a warm thank-you, or give them a real vote: they would score the finalists, and their scores would count.',
    teaser: 'Your citizens’ panel is unhappy.',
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
        title: 'The panel stays, for now.',
        headline: 'Fund thanks citizens’ panel, changes nothing',
        explanation:
          'Being asked and then ignored is worse than not being asked. Panel members will tell their neighbours what happened to their comments.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'A REAL VOTE', tone: 'navy' },
        title: 'The public now scores your finalists.',
        headline: 'Citizens get a vote on which grants the fund makes',
        explanation:
          'Input that can’t change outcomes is only a gesture. Now the panel’s scores are averaged in before the final pick, so they can. Some scientists worry about quality; watch what happens to it, and to diversity, next year.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'sharedStandards',
    year: 2,
    answers: 0,
    section: 'ONLINE · FRIDAY',
    headline: '“The fund is rigged,” say online critics. Reviewers call them cranks.',
    dek: 'A popular blog claims the fund’s grants go to friends of friends.',
    kicker: 'THE POST HAS A MILLION VIEWS',
    prompt:
      'Criticism only works when both sides answer to some standards they share. You could agree with the critics on how to test their claim and check it together, or dismiss them for not being scientists.',
    teaser: 'A blog post about the fund is spreading.',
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
        title: 'You answered the claim instead of the critics.',
        headline: 'Fund and its critics agree on a test, and publish the results together',
        explanation:
          'An argument only goes somewhere when both sides accept the same rules for settling it. Agreeing on those first, then checking, turns a shouting match into an inquiry, and some critics into allies.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'DISMISSED', tone: 'orange' },
        title: 'The critics are louder now.',
        headline: 'Fund dismisses critics as “not real scientists”',
        explanation:
          'Brushing off criticism because of who makes it tells everyone watching that the fund can’t be questioned. The claim is still out there, unanswered.',
        newsTone: 'bad',
      },
    ],
  },
  {
    id: 'consensus',
    year: 4,
    answers: 1,
    section: 'HEALTH · THURSDAY',
    headline: 'Officials want to know: are microplastics making us sick?',
    dek: 'Fund-backed teams disagree. There is no scientific consensus yet.',
    kicker: 'A DECISION IS DUE THIS YEAR',
    prompt:
      'Most science that matters for policy has no consensus yet. You could say nothing until there is one, or report what is known, what isn’t, and how the researchers are testing it.',
    teaser: 'Health officials have asked for your help.',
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
        title: 'Officials decided without you.',
        headline: 'Microplastics rules set without fund’s research',
        explanation:
          'Waiting for agreement can mean saying nothing when it matters most. Decisions get made anyway, with less of the evidence on the table.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'REPORTED', tone: 'navy' },
        title: 'You shared what is known, and what isn’t.',
        headline: 'Fund reports what scientists know and don’t know about microplastics',
        explanation:
          'Consensus isn’t the only signal worth sharing. How scientists are responding to the evidence, what they are testing and what would settle it, helps people make decisions now.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'auditError',
    year: 2,
    answers: 1,
    section: 'INVESTIGATIONS · MONDAY',
    headline: 'Audit finds a mix-up: three grants went to the wrong proposals',
    dek: 'A spreadsheet error swapped scores between applicants. Nobody outside the fund knows yet.',
    kicker: 'THE AUDITORS’ REPORT IS ON YOUR DESK',
    prompt:
      'You could quietly fix it and move on. Or you could say what went wrong, fund the three proposals that should have won, and explain how you will stop it happening again.',
    teaser: 'The auditors have finished their report.',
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
        title: 'Nobody knows. For now.',
        headline: 'Fund says its review “ran smoothly” this year',
        explanation:
          'The error is fixed, but the three applicants who should have won still don’t know. Audits get read, and staff talk. A hidden mistake that comes out later costs far more trust than one you admit.',
        nextNote: 'The auditors’ report will be published next year.',
        newsTone: 'neutral',
      },
      {
        stamp: { text: 'CORRECTED', tone: 'navy' },
        title: 'An awkward headline, and a deserved one.',
        headline: 'Fund admits scoring error, funds the three it wrongly turned down',
        explanation:
          'Owning a mistake and explaining the fix costs something now. It also shows people that the fund will tell them when it gets things wrong, which is exactly why they can believe it when it says things went right.',
        newsTone: 'good',
      },
    ],
  },
  {
    id: 'flatNo',
    year: 2,
    answers: 0,
    section: 'CAMPUS · WEDNESDAY',
    headline: 'Rejected in one line: “Nobody told us what was wrong”',
    dek: 'Almost everyone who applies to the fund gets the same form letter back.',
    kicker: 'APPLICANTS WANT TO KNOW WHY',
    prompt:
      'Your reviewers wrote down what they thought of each proposal they read. Applicants never see it. You could send those comments out so people know what to fix, or keep the form letter, which is quick and starts no arguments.',
    teaser: 'Applicants are comparing their rejection letters.',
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
        title: 'A no that people can use.',
        headline: 'Fund starts telling applicants why they were turned down',
        explanation:
          'A flat no teaches nobody anything. Comments let people fix what was weak, and they let applicants check that someone really read their work. They help most outside the elite schools, where there may be no colleague down the hall who knows how to win a grant. Expect more of those applicants next year.',
        newsTone: 'good',
      },
      {
        stamp: { text: 'FORM LETTER', tone: 'orange' },
        title: 'Quick, tidy and no help to anyone.',
        headline: 'Fund: “We are unable to comment on individual applications”',
        explanation:
          'The letter saves time and avoids arguments. But people who never learn why they lost start to guess, and the guesses are rarely kind. Some good ideas were one fix away, and now nobody will tell them which.',
        newsTone: 'neutral',
      },
    ],
  },
];
