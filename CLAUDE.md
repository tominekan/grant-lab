# Grant Lab — PHIL 1800 final project

A browser game that teaches ideas from PHIL 1800 (philosophy of science) to a general audience. The player runs a science-funding foundation for 10 years. They design a grant-review scheme, then respond to yearly scenarios that test it. The aim is to show how values, who gets to judge, and how a funder responds to criticism all shape whether the public trusts science.

## Course assignment

"Create a shareable media project that introduces ideas from the course to a broad public audience." Expected effort is 6–10 hours.

Rubric:
- Accurate ideas and a sophisticated perspective (35)
- Accessible to a broad audience (30)
- Expected level of effort (25)
- Fun and engaging (20)

Implications for the build:
- The philosophy has to be accurate, and it has to come from the game's mechanics, not only from the text.
- The game must be playable by someone who has never taken the class.
- Scope has to stay small enough to finish.

## Design decisions (settled — don't undo these without asking)

- **Layout: Retro Bowl-style hub.** A home screen shows the stats and menu buttons, with a large **Next** button in the bottom-right corner. Reviews and scenarios take over the whole page. Edit Scheme and How to Play open as separate pages with a Back to hub button.
- **Visual style: "research journal" made to feel like a game.** Serif headlines, thin double lines, offset block shadows. Not cartoony, not dark mode.
- **No author names or citations in the game.** It teaches ideas in plain language. The mapping from ideas to readings (below) is for the developer and the professor only.
- **Stats shown to the player:** public trust (0–100) and budget left. **There is no "trustworthiness" meter** (it was removed on purpose). Speed, cost, grant quality and diversity of ideas appear only on the reviews page and in the final results.
- **Hub number sizes:** keep the stat numbers modest (~30px), with no explanatory text under the bars. **Budget left** is the money in hand minus the current scheme's yearly cost, shown as "$7.8k / $18.4k".
- **Money on screen adds up.** Costs are counted to the nearest $100 and `formatMoney` shows the same precision, so never round further for display.
- **Wording:** "the fund" (not foundation), "grants" (not slots), "Diversity", trust "out of 100" (no %), "Remove", American spelling, and text that sounds like a person wrote it.
- **Each scenario has exactly two choices.** For example: redesign the process, or say nothing.
- **Edit Scheme has no right sidebar.** Save scheme sits in the bottom-right corner. Pressing it saves and goes straight to the hub. The forecast dialog that showed each stat now vs. after was removed on purpose: players find out what a scheme does by running it. Only the yearly cost is shown while editing.
- **A scheme the fund can't afford can't run.** If it costs more than the money left, the hub disables Next and says to make it cheaper in Edit Scheme (this is how budget cuts bite).
- **Lose condition:** public trust reaches 0 and the foundation closes. **Win:** finish 10 years. The final grade uses one fixed weighting (`schemeConfig.grade.weights`: quality, diversity and public trust ×2; speed and cost ×1). There is no mission choice (the mission-select screen was removed on purpose).
- **Responding to criticism must not always cost trust.** A real redesign can dip public trust briefly but raises it over time. Saying nothing or making a token fix looks fine at first, then backfires later. Dodging again makes each later dodge's delayed losses bigger (`schemeConfig.story.dodgeEscalation`), so always dodging usually closes the foundation near the end, while always responding survives. This asymmetry is the core lesson of the game.

## Game loop

The order is settled: **edit the scheme → the reviews run → a news event → back to edit.**

1. Title screen → **New game** goes straight to the hub. **How to Play** opens that page first, then the hub.
2. **Hub**: public trust, budget left, and three tiles: Edit Scheme (large), Idea Collection, How to Play. **Next** runs the year.
3. **Reviews** (full page, `src/screens/YearReview.tsx`): the year's proposals flow through the player's scheme as dots (orange for the elite schools, navy for everyone else; Skip, and no motion with reduced-motion). Then the reveal: how many of the year's excellent proposals were funded (true quality ≥ `schemeConfig.review.excellent`), the funded list and the best missed ones with made-up titles (`src/content/proposals.ts`), a dot in the same colors for the school (no text; the key is under the diagram) and the reason each was missed (never read, turned down, not picked, no grant left), plus Quality, Diversity, public trust and budget. The diagram runs left to right, or top to bottom at 720px and narrower so the text stays readable; a line that skips a column runs beside the blocks (`FlowDiagram.tsx`).
4. **Scenario** (full page, every year): a newspaper clipping (fictional paper: "The Daily Ledger"), then "What do you do?" and two choices with their costs: the one-off amount, then the yearly difference if there is one ("−$4k", "−$300 a year"; `choiceYearly`). A choice that changes the scheme also says "You have to keep this change for two years." Other effects stay hidden until the player chooses.
5. **Back on the hub** (there is no outcome page, removed on purpose): the public trust bar picks out what the choice changed, and a **New idea unlocked** card slides in under the stats if it unlocked one. The card stays until it is closed or the player leaves the hub. Nothing predicts later trust. In the final year the choice leads straight to the results, which list the idea.
6. Repeat for 10 years, then show the final results: grade, rank, yearly averages (Cost in dollars a year, the others out of 10), a public-trust chart over the 10 years, and the ideas found.

Reviews are paid for, and the year's income arrives, before the news breaks, so a choice can only cost what is really left. `world.year` moves on as soon as the reviews have run; the year on the review and scenario screens is `lastYear.year`.

**Keep text short (settled).** The UI was trimmed on purpose. No decorative labels (volume numbers, kickers, stamps), no text that repeats a button or heading, no teasers. A scenario prompt gives only context the two choices don't, and never gives the idea away. The Newsroom and Reviewers pages, the grants-funded count and the last-year summary were removed; don't bring them back without asking.

The foundation's name in the mockups is "The Open Science Fund" (a placeholder).

## Scheme model

Every tunable number lives in ONE module, `src/sim/config.ts` (`schemeConfig`), so balancing never needs code changes.

### Core idea
Don't add up fixed stat scores. Each year, run a small simulation: generate proposals, send them through the player's graph of blocks and lines, and measure what actually got funded. A block's 1–10 stats are inputs to that simulation. A line is a rule about which proposals move on; it never carries its own quality score.

### Editor vs. simulation, and the data format
The Edit Scheme screen only creates and edits a `Scheme` object. `validateScheme()` (on Save) and `runYear()` only read it. Neither side knows about the other. A `Scheme` is plain JSON (`src/sim/types.ts`):
- `reviewers: ReviewerNode[]`. Each node has `id`, `type` (one of the five block types) and `column` (used only for layout). Its stats come from `type` via config, not from the node.
- `lines: Line[]`. Each line has `id`, `from` and `to` (a reviewer id, or the fixed ids `'pool'` and `'funded'`), `port` (`'out'` for the pool, otherwise `'reviewed' | 'turnedDown'`), `kind` (`'best' | 'lottery' | 'everyone'`) and `size` (`'few' | 'some' | 'many'`, ignored unless `lineHasSize(line)`). Array order is the order lines were drawn.
- `grantSlots: number`.
- Application pool and Funded are never stored as nodes.

**Everyone gets read (settled).** The starting scheme reads every application, as real funders do. The General Population block stands in for that first check. Skipping applications with a pool lottery is cheaper, but it has to be the player's choice, never the default.

**Editing** goes through the pure functions in `src/game/schemeEditor.ts` (`applyEdit(scheme, action)` for the UI reducer). They refuse any line that breaks a rule, using the same `lineErrors()` that `validateScheme` uses. They close empty columns. Ids are derived from what's on the board, so a removed block's id can be reused; the UI must clear selections that point at removed items.

### Board layout (settled): column grid
- Blocks snap into **columns**: Application pool on the far left, Funded on the far right, and any number of reviewer columns in between. A column can hold any number of blocks.
- Lines only go **rightward**, to a later column, so cycles can't be drawn.
- The app does the layout; nothing is dragged freely. Lines are hand-drawn SVG curves between port dots.
- A line that skips a column goes around the blocks there (above, below or between them), never through one, and each line gets its own lane (`src/screens/scheme/route.ts`).
- Connecting works by dragging from a port to a block, by dragging a line type from the sidebar onto a port, or by clicking a port and picking a target from a list (keyboard- and phone-friendly).
- Blocks are dragged from the sidebar into a column or a gap (clicking adds one at the end). Backspace/Delete removes the selected block or line. Ctrl/Cmd + Z undoes the last edit and Ctrl/Cmd + Shift + Z (or Ctrl + Y) redoes it, as do the Undo and Redo buttons beside the zoom buttons; only within the current visit to Edit Scheme; news choices and finished years can't be undone.
- The board zooms from 50% to 200% (`src/screens/scheme/useZoom.ts`): pinch on a trackpad or Ctrl/Cmd + scroll, toward the pointer, or the − / 100% / + buttons in its bottom-right corner. Positions on the board are measured in unzoomed pixels.

### Proposals (generated each year)
- About 200 per year. Each has hidden `trueQuality`, `novelty`, and `elite` (from one of the five elite schools, ~40%). The distributions are in config.
- `trueQuality` does NOT depend on `elite`. Any advantage elite proposals get comes from reviewer bias, not from merit.
- `panelScore` = the average of every score a proposal has received so far. Selection lines and the pass mark always use it.

### Blocks (reviewers)
Each block has C, S, Q, D on a 1–10 scale.

| Block | C | S | Q | D |
|---|---|---|---|---|
| General Population | 2 | 5 | 3 | 8 |
| General Scientists | 5 | 5 | 5 | 5 |
| Relevant Experts | 8 | 4 | 9 | 3 |
| Underrepresented General Scientists | 6 | 4 | 5 | 9 |
| Underrepresented Relevant Experts | 9 | 3 | 9 | 9 |

Fixed blocks, always present and not deletable:
- **Application pool**: the source. No stats.
- **Funded**: the sink. It has `grantSlots` (default 8).

The "Underrepresented" blocks are as accurate (Q) as their mainstream counterparts. Their small cost and time premium stands for a smaller, overloaded recruiting pool, not worse reviewers. The game doesn't explain this (the block settings text was removed on purpose).

#### How stats drive the simulation (formulas in `src/sim/simulate.ts`, constants in config)
- **Cost (C):** paid per proposal actually reviewed, so cutting proposals before an expensive block makes it cheaper.
- **Speed (S):** sets a block's stage time, which also grows with how many it reviews.
- **Quality (Q):** sets random scoring noise.
- **Diversity (D):** low D means scores lean toward elite schools and against novel ideas.
- **Shared blind spot:** each block TYPE adds one extra error per proposal per year. Every reviewer of that type repeats it; a different type has its own. This stands for a community's shared assumptions.

#### Mixing bonus (emergent, no special case)
Because `panelScore` averages every block's score, mixing mainstream and underrepresented reviewers on the same proposals cancels part of the bias, lowers noise, and averages out two independent blind spots. Two blocks of the same type only average away noise. Don't hard-code a bonus. Result: a mixed panel wins on Quality, but it can't beat Underrepresented Relevant Experts alone on Diversity (the Diversity ratios cap at 1).

### The editor is deliberately small (settled)
It was cut down so a new player can learn it in about a minute. Don't bring back the removed controls (four ports, two cut-offs, the quality bar slider, Second-chance, separate Random and Lottery, a claim-order field, the Try again next year line with its waiting list of resubmitted proposals, typing in how many a line takes) or hide them behind an "Advanced" toggle without asking.

### Outputs of a reviewer block
Every reviewer block has two outputs. The **pass mark** between them is fixed (`schemeConfig.passMark`, 0.6). Players can't change it and the game never shows the number; the quality bar slider that did was removed on purpose, because it often changed nothing.
- **Passed**: proposals with `panelScore` at or above the pass mark.
- **Turned down**: the ones below it.

Each proposal leaves by exactly one of the two, so grants can go unspent when too few pass.

Sorting has NO cost, time or quality of its own. A block whose Passed output has no line shows a warning.

### Lines (connections)
Lines have NO stats of their own: no cost, no time, no quality. There are three types:
- **Best**: the highest `panelScore`s. It trusts the upstream block's judgment completely, so it magnifies both that block's accuracy and its bias.
- **Lottery**: a uniform random draw among the proposals at that output. It doesn't add the upstream block's bias.
- **Everyone**: no limit.
- **Sizes, not numbers.** Players should think about the trade-off, not count proposals. A Best or Lottery line is **Few, Some (default) or Many**. The line settings have no explanatory note and no "from → to" subtitle (removed on purpose); the selected line is highlighted on the board. `lineLimit()` in `simulate.ts` is the only place a size becomes a number, from `schemeConfig.lineSizes`: out of the pool, 25 / 50 / 100 applications read; between reviewers, 2× / 4× / 8× the grant slots.
- **A Best or Lottery line into Funded has no size**: it fills its share of `grantSlots`. The slots on the Funded block are the only count the player sets.
- If a line's size is more than what's available, it takes all of them.
- From the Application pool only Lottery and Everyone are allowed (nothing has been scored yet).

### Multiple lines in and out of a box
- **Fan-out**: several lines can leave the same output, and a proposal never travels down two of them. The picking order is fixed: Best, then Lottery, then Everyone (`linesInPickOrder`). Two Best or two Lottery lines pick in the order they were drawn; several Everyone lines split what's left evenly, at random. Line settings explain this in a yellow note, only when lines share an output.
- **Fan-in**: a block with several incoming lines reviews the union of all incoming proposals, with duplicates removed.
- **Graph rules**:
  - Must be acyclic.
  - Must have at least one path from Application pool to Funded.
  - Every reviewer block needs at least one incoming line.
  - Enforce these when the player saves, with clear error messages.
- **Funded**: the lines into it split `grantSlots` evenly (settled), each funding its own picks in its own order; they never compete on score, so a lottery winner keeps its grant. An odd grant goes to the line that picks first (Best, Lottery, Everyone). If a line runs out, the others fill its slots. Line settings say so in a yellow note when Funded has several lines.

### Yearly outputs (what the reviews screen shows; formulas in `simulate.ts`)
- **Cost ($):** the sum over blocks of cost per proposal × proposals reviewed. A scheme that costs more than the money left can be saved, but not run.
- **Time (weeks):** the longest path from Application pool to Funded (parallel branches take the max).
- **Quality (1–10):** how close the funded set comes to the best possible: 1 = no better than the pool average, 10 = the true best N.
- **Diversity (1–10):** how representative the funded set is of the applicant pool, by non-elite share and novelty. 10 = as varied as the people who applied. Random selection lands near 10; biased Best pipelines land lower.
- **Money** is stored in whole dollars and shown as "$32k". **Budget:** $15k start and $14k a year. That affords the starting scheme plus one or two promises from the news, but not all of them at once (~$17k).

### Public trust
Scenarios are the main driver. Delayed effects land when the next year starts; the reviews screen says how much came "from earlier choices" or from breaking a promise, measured from the hub's numbers (`lastYear.trustBefore`). The scheme adds a small yearly drift from Quality and Diversity, capped at ±3 (`trustDrift()`).

### Edit Scheme UI
- **Settings open as a small, squarish card in the board's bottom-left corner**, across from the zoom buttons (settled). They were tried in the left sidebar and made it too crowded; the sidebar holds only the block and line lists. On phones the card sits between the board and Save. On desktop the editor fills the window, and the board and sidebar scroll separately.
- Block palette: only the five reviewer blocks above. Application pool and Funded are fixed on the board.
- Clicking a line opens its settings: type, and Few / Some / Many (Best and Lottery lines that don't end at Funded).
- Clicking a block opens its settings: the type. No column picker and no explanatory text (both removed on purpose).

## Idea cards (13 total)

All 13 are in `src/content/ideas.ts`. Card text stays plain language with no author names. Each yearly scenario unlocks one card from the choice that responds. "Feedback beats a flat no" and its scenario were removed on purpose: they had no source in the course and weren't about the project's core ideas.

| # | Card | Plain-language idea | Unlocked by | Source in the course (developer reference only) |
|---|---|---|---|---|
| 01 | Values are part of the science | Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most | falseAlarm | Douglas & Branch: argument from inductive risk, rejecting the value-free ideal |
| 02 | The pipeline promise | "Basic research always pays off later" is a hopeful assumption with little systematic evidence | budgetCut, pickingWinners | Douglas & Branch: critique of the linear model |
| 03 | A fair lottery | When good proposals can't be reliably ranked, a random draw among the ones that pass is the honest choice | tieBreaker | Douglas & Branch, fn 16: modified lotteries |
| 04 | Freedom with responsibility | Researchers are responsible for the harms they can see coming, even in "pure" research | dualUse | Douglas & Branch: dual-use research, freedom from vs. with responsibility |
| 05 | What would change your mind? | A trustworthy expert can say what evidence would change their view | changeMind | Schipani, borrowing Douglas's test |
| 06 | Prestige isn't expertise | A panel judges better when people with different backgrounds can challenge each other | eliteExpose, donor, openDoors | Longino via Santana & Lopez-Huertas: tempered equality of intellectual authority |
| 07 | Trust is earned by responding | Owning a mistake and explaining the fix builds trust that is deserved | auditError | Schipani: responsiveness model of trust |
| 08 | Honest broker | Lay out the options instead of claiming the science dictates one policy | honestBroker | Schipani, citing Post & Bienzeisler |
| 09 | A voice without a vote | Input that can't change outcomes is only a gesture | publicVote | Longino's responsiveness norm; tokenism (Santana & Lopez-Huertas) |
| 10 | Shared standards | Criticism only works when both sides answer to some agreed standards | sharedStandards, keptWord | Longino's norm of shared public standards |
| 11 | Disagreement isn't failure | Reporting a split along with the evidence on each side can keep trust | splitPanel | Schipani: reporting disagreement |
| 12 | Taking only what's useful | Using a community's knowledge selectively, on your own terms, is taking, not including | localKnowledge | Santana & Lopez-Huertas: extraction / bounded recognition |
| 13 | Consensus isn't the only signal | Important science often has no consensus yet, so look at how experts respond to evidence, not only how many agree | consensus | Schipani: limits of the consensus model |

## Scenarios

Every year brings one. Priority: the exposé, then good news the fund has earned, then the next yearly scenario in this game's seeded order (`storyScenarioFor(world, fired, seed, promisesKept)`). Each fires at most once. The 13 yearly scenarios live in `src/content/yearScenarios.ts`, each with an earliest year, costs, trust now and later, an idea, `answers` (which choice really responds: A in about half, B in the rest) and `effects`:
- `scheme`: a change to the player's scheme (`src/game/schemeChanges.ts`: swap in underrepresented reviewers, or add them as a last step if there are no mainstream experts or scientists to swap; experts only (who then read a "Some" lottery, since they can't afford to read everyone); a lottery on every line into Funded; a public vote before Funded; fewer or more grants; Few lines to Some; a lottery among the turned down; General Scientists as a last check, before a public vote if there is one).
- `income`: a budget change for the next few years (budgetCut: −$3k for 2 years; honestBroker: +$2k for 2 years for taking the senator's terms).
- `applicants`: more applicants from outside the elite schools for a few years (localKnowledge).

budgetCut, donor, splitPanel, tieBreaker, falseAlarm, dualUse, changeMind, honestBroker, localKnowledge, publicVote, sharedStandards, consensus, auditError.

**Every scenario must be about the fund's own grants (settled):** who applies, what gets picked, who judges, or how the fund answers for it. Advising politicians or judging one lab's paper doesn't count. Between them they cover each judgement a funder makes:

| Judgement | Scenario |
|---|---|
| Which questions get studied | honestBroker |
| Must it be useful? | budgetCut |
| Could it do harm? | dualUse |
| Safe bets or ideas that split reviewers | consensus |
| How good is good enough | falseAlarm |
| Choosing between near-ties | tieBreaker |
| Who judges, and does prestige count | donor, eliteExpose |
| Does the public get a say | publicVote |
| Whose knowledge counts | localKnowledge |
| What to do when reviewers disagree | splitPanel |
| How would you know you're wrong | changeMind |
| Owning mistakes, answering critics | auditError, sharedStandards |

### Good news (settled)
Stories a fund earns by doing well (`src/content/goodNews.ts`, numbers in `schemeConfig.story.goodNews`). Each takes that year's news slot, only in **years 3 to 7**, at most 2 a game. Both choices pay, and all the money arrives at once, so it can still be spent; the choice is what to do with success.

| Story | Earned by | Responds | Other choice |
|---|---|---|---|
| pickingWinners | Two-year average quality ≥ 7.5 and diversity ≥ 8.5 | Share your misses too: +$3k, trust +3 later (idea 02) | Star in the advert: +$5k, trust +2 now, −4 later (a dodge) |
| openDoors | Two-year average diversity ≥ 9.3 | Spend half on outreach: +$2k, more applicants from outside the elite schools for 2 years (idea 06) | Bank the prize: +$4k (not a dodge) |
| keptWord | Two promises made by responding and kept to the end (`promisesKept`) | Take less, and invite an outside check: +$3k, trust +3 later (idea 10) | Take the full bonus: +$5k (not a dodge) |

### Promises (settled)
A choice that changes the scheme is a promise to keep it that way for the next 2 years of reviews (`src/game/promises.ts`, numbers in `schemeConfig.story`). The game makes the change itself, only with controls the editor already has; the player can undo it, at a price.

| Choice | Must keep | Breaking it |
|---|---|---|
| donor: take the money (dodge) | Every reviewer is Relevant Experts | The donor takes back the $6k |
| budgetCut: promise every grant pays off (dodge) | At most 5 grants | Lawmakers cut the budget by $3k a year for 2 years |
| honestBroker: a few big studies of the ban (dodge) | At most 4 grants | The senator's extra $2k a year stops |
| honestBroker: many small studies | At least 10 grants | Trust −7 |
| consensus: a longer list | No line set to Few | Trust −7 |
| changeMind: fund a few you turned down | A Lottery line from Turned down to Funded | Trust −7 |
| dualUse: outsiders check for harm | A General Scientists block leads to Funded | Trust −7 |
| tieBreaker: draw lots | Every line into Funded is a Lottery | Trust −7 |
| publicVote: a real vote | Every line into Funded comes from a General Population block | Trust −7 |
| eliteExpose: redesign | An underrepresented block leads to Funded | Trust −6 that year, −6 the next |

- It is checked when the player presses Next, so trying things in the editor is free. Until then the hub shows an orange "You’re breaking your promise to draw lots" card with the rule, one entry per promise; it can't be dismissed, and Next still works. It names money at stake but never the trust loss.
- **A broken promise is always named** the same way on the hub, on choices that clash and on the reviews page ("−7 from breaking your promise to draw lots"), from one table (`promiseName`).
- The punishment comes once, then the promise is over. Breaking a trust promise also cancels the gains still to come, counts as a dodge and grows with earlier dodges. It must always end up worse than never having promised. Promises made by dodging cost only money, because undoing a bad deal shouldn't cost trust.
- Two dodges can clash with other promises: the gift (with redesign, public vote, outside check) and sure things (with many small studies). Then the later choice breaks the earlier promise, and says so in orange. Any other clash is the game's job to avoid (`changeKeepingPromises`).
- Keeping every promise must stay affordable once the rest of the scheme is cut back (tested). That is why income is $14k.
- splitPanel, auditError, sharedStandards and falseAlarm change no scheme on purpose: they are about how the fund answers for its decisions. localKnowledge changes who applies.

### The exposé (triggered)

**"Elite-schools exposé"** (`src/content/scenarios.ts`). It must grow out of the simulation, never a fixed number: it fires once, the first year from year 3 on when elite schools took ≥ 50% of the grants over the last 2 years (they send ~40% of applications). The headline, dek and chart print those real shares. The starting scheme (`DEFAULT_SCHEME`: the General Population reads every application, Relevant Experts read a "Few" shortlist, the best fill the 8 grants, ~$10.6k/yr) has a narrow final pick on purpose, about 56% elite, so the story breaks in most games; a player who already diversified never sees it.
- **A. Redesign the process** (−$4k): swaps the first mainstream expert block for its underrepresented twin, or adds one if there is none (elite share falls to ~45%, diversity rises, quality holds), trust −2 now, +4 and +4 over the next two years. Unlocks idea 06.
- **B. Say nothing** ($0): trust holds now, then −4 and −6 over the next two years as the pattern repeats.

## Visual design tokens

- **Fonts (Google Fonts):** Newsreader (serif; headings, numbers, buttons) and Libre Franklin (sans; body and labels). Body text 13–15px. Labels are small caps: 10–11px, letter-spacing about 0.14em.
- **Weights:** stay at 400–600 and avoid heavy bold. Bold, tightly spaced type made earlier versions look "AI-generated".
- **Colors:**
  - ink #111827
  - body text #374151
  - muted #4b5563
  - rules #e5e7eb
  - panel #f6f7f9
  - page background on full-page scenes #f3f4f6
  - accent navy #1e3a8a (highlight tint #eff3fb)
  - accent orange #c2410c (warnings, "idea unlocked", the Next button's shadow)
  - yellow #eab308 on tint #fef9c3 (the line-order note in Edit Scheme)
- **Motifs:**
  - double rule under headers: a 1px line, a 3px gap, then a 1px line (not on Edit Scheme, where the board hides half of it: one line only)
  - hard offset shadows, e.g. `5px 5px 0 #111827` or `5px 5px 0 #c2410c`
  - slightly rotated newspaper clippings and idea cards
  - dashed lines for advisory or lottery links
- **Accessibility:**
  - use real `<button>` and `<a>` elements
  - text contrast of at least 4.5:1
  - don't use emoji as icons; use simple stroke SVGs instead

## Mockups

The design canvas (Claude Design) is at https://claude.ai/artifact/MShRf3c3gLtEyFuQgczYfj. The **"Hub layout"** page is the current direction:
- `Hub.dc.html`: home
- `HScheme.dc.html`: Edit Scheme, with a forecast dialog the game no longer has
- `HSchemeForecast.dc.html`: the same screen with the dialog open
- `HHow.dc.html`: How to Play
- `HEvent.dc.html`: scenario
- `HResult.dc.html`: outcome (a page the game no longer has)

The canvas's other pages (Explorations, Swiss Grid flow, Research Journal flow) are earlier explorations. Use them only for reference. For example, the Research Journal flow has the final-results screen in this style (ignore its mission-select screen).

## Tech stack (settled)

- **Vite + React + TypeScript**, a static site deployed to **Netlify** (`netlify.toml`: build `npm run build`, publish `dist`).
- **No router.** Screens are a state machine (`screen` in state): title → hub → review → scenario → hub → … → results. Edit Scheme and How to Play are hub sub-screens.
- **The game logic is pure TS with no React**, in `src/sim/` (simulation) and `src/game/` (reducer, state). React only renders state and dispatches actions through `useReducer`.
- **Seeded random numbers** (`src/sim/rng.ts`) so runs replay exactly. The yearly cost on the hub and in Edit Scheme is the same seeded estimate (`estimateCost`).
- **Content as typed data:** `src/content/scenarios.ts` and `src/content/ideas.ts`.
- **Styling:** plain CSS with the design tokens as custom properties in `src/styles/tokens.css`. No Tailwind.
- **Charts and the pipeline:** hand-drawn SVG, no chart library.
- **Save:** game state goes in `localStorage` (wrap it in try/catch).
- **Fonts:** Google Fonts `<link>` in `index.html`.
- **Tests:** Vitest. **All tests live in `tests/`**, mirroring `src/` (`tests/sim/`, `tests/game/`, shared helpers in `tests/helpers.ts`); never put test files next to the code. Vitest only looks in `tests/`. Mainly balance tests that play many automated runs, e.g. "always redesign" vs. "always say nothing", to check that the core asymmetry really holds.

## Open questions

- None.
