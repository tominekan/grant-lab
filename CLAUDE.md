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

- **Layout: Retro Bowl-style hub.** A home screen shows the stats and menu buttons, with a large **Next** button in the bottom-right corner. Scenarios and outcomes take over the whole page. Edit Scheme and How to Play open as separate pages with a Back to hub button.
- **Visual style: "research journal" made to feel like a game.** Serif headlines, thin double lines, offset block shadows and stamps (e.g. "ACCEPTED"). Not cartoony, not dark mode.
- **No author names or citations in the game.** It teaches ideas in plain language. The mapping from ideas to readings (below) is for the developer and the professor only.
- **Stats shown to the player:** public trust (0–100) and budget left. The home page also shows grants funded and ideas collected. **There is no "trustworthiness" meter** (it was removed on purpose). Speed, cost, grant quality and diversity of ideas appear only in the Edit Scheme forecast and in outcomes.
- **Hub number sizes:** keep the stat numbers modest (~30px), with no explanatory text under the bars.
- **Each scenario has exactly two choices.** For example: redesign the process, or say nothing.
- **Edit Scheme has no right sidebar.** Save scheme sits in the bottom-right corner. Pressing it opens a forecast dialog that shows each stat now vs. after the change, plus budget left. The dialog has two buttons: Keep editing, and Confirm and return to hub. There is no extra text below the forecast table.
- **A scheme the fund can't afford can't run.** If it costs more than the money left, the hub disables Next and says to make it cheaper in Edit Scheme (this is how budget cuts bite).
- **Lose condition:** public trust reaches 0 and the foundation closes. **Win:** finish 10 years. The final grade uses one fixed weighting (`schemeConfig.grade.weights`: quality, diversity and public trust ×2; speed and cost ×1). There is no mission choice (the mission-select screen was removed on purpose).
- **Responding to criticism must not always cost trust.** A real redesign can dip public trust briefly but raises it over time. Saying nothing or making a token fix looks fine at first, then backfires later. Dodging again makes each later dodge's delayed losses bigger (`schemeConfig.story.dodgeEscalation`), so always dodging usually closes the foundation near the end, while always responding survives. This asymmetry is the core lesson of the game.

## Game loop

1. Title screen → **New game** goes straight to the hub.
2. **Hub**: shows stats and menu. Tiles: Edit Scheme (large), Reviewers, Idea Collection, Newsroom, How to Play. The bottom bar previews the next scenario; **Next** starts it.
3. **Scenario** (full page, every year): a newspaper clipping (fictional paper: "The Daily Ledger") with a small chart, then "What do you do?" and two choices with their costs. Effects stay hidden until the player chooses.
4. **Outcome** (full page): a stamp, the next-morning headline, the changes to budget and public trust, and often a **New idea unlocked** card.
5. **Your scheme at work** (full page, `src/screens/YearReview.tsx`): the year's proposals flow through the player's scheme as dots (orange for the elite schools, navy for everyone else; Skip, and no motion with reduced-motion). Then the reveal: how many of the year's excellent proposals were funded (true quality ≥ `schemeConfig.review.excellent`), the funded list and the best missed ones with made-up titles (`src/content/proposals.ts`) and the reason each was missed (never read, scored below the bar, not picked, no grant left, sent back), plus Quality and Diversity. It ends: "Real foundations never get to see this page." **Next** returns to the hub, so the player can act on what they saw.
6. Repeat for 10 years, then show the final results: grade, rank, yearly averages, a public-trust chart over the 10 years, and the idea collection.

The foundation's name in the mockups is "The Open Science Fund" (a placeholder).

## Scheme model

Every tunable number lives in ONE module, `src/sim/config.ts` (`schemeConfig`), so balancing never needs code changes.

### Core idea
Don't add up fixed stat scores. Each year, run a small simulation: generate proposals, send them through the player's graph of blocks and lines, and measure what actually got funded. A block's 1–10 stats are inputs to that simulation. A line is a rule about which proposals move on; it never carries its own quality score.

### Editor vs. simulation, and the data format
The Edit Scheme screen only creates and edits a `Scheme` object. `validateScheme()` (on Save) and `forecast()` / `runYear()` only read it. Neither side knows about the other. A `Scheme` is plain JSON (`src/sim/types.ts`):
- `reviewers: ReviewerNode[]`. Each node has `id`, `type` (one of the five block types), `column` (used only for layout) and `bar` (the quality bar, 0–1). Its stats come from `type` via config, not from the node.
- `lines: Line[]`. Each line has `id`, `from` and `to` (a reviewer id, or the fixed ids `'pool'` and `'funded'`), `port` (`'out'` for the pool, otherwise `'reviewed' | 'turnedDown'`), `kind` (`'best' | 'lottery' | 'everyone' | 'tryAgain'`) and `size` (`'few' | 'some' | 'many'`, ignored unless `lineHasSize(line)`). Array order is the order lines were drawn.
- `grantSlots: number`.
- Application pool and Funded are never stored as nodes.

**Everyone gets read (settled).** The starting scheme reads every application, as real funders do. The General Population block stands in for that first check. Skipping applications with a pool lottery is cheaper, but it has to be the player's choice, never the default.

**Editing** goes through the pure functions in `src/game/schemeEditor.ts` (`applyEdit(scheme, action)` for the UI reducer). They refuse any line that breaks a rule, using the same `lineErrors()` that `validateScheme` uses. They clamp the quality bar to 0–1 and close empty columns. Ids are derived from what's on the board, so a removed block's id can be reused; the UI must clear selections that point at removed items.

### Board layout (settled): column grid
- Blocks snap into **columns**: Application pool on the far left, Funded on the far right, and any number of reviewer columns in between. A column can hold any number of blocks.
- Ordinary lines only go **rightward**, to a later column, so same-year cycles can't be drawn. The only line that goes left is **Try again next year** (see below).
- The app does the layout; nothing is dragged freely. Lines are hand-drawn SVG curves between port dots.
- Connecting works by dragging from a port to a block, by dragging a line type from the sidebar onto a port, or by clicking a port and picking a target from a list (keyboard- and phone-friendly).
- Blocks are dragged from the sidebar into a column or a gap (clicking adds one at the end). Backspace/Delete removes the selected block or line.

### Proposals (generated each year)
- About 200 per year. Each has hidden `trueQuality`, `novelty`, and `elite` (from one of the five elite schools, ~40%). The distributions are in config.
- `trueQuality` does NOT depend on `elite`. Any advantage elite proposals get comes from reviewer bias, not from merit.
- `panelScore` = the average of every score a proposal has received so far. Selection lines and the quality bar always use it.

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

The "Underrepresented" blocks are as accurate (Q) as their mainstream counterparts. Their tooltip (text in config) explains the small cost and time premium as a smaller, overloaded recruiting pool, so it never reads as "diversity is a burden."

#### How stats drive the simulation (formulas in `src/sim/simulate.ts`, constants in config)
- **Cost (C):** paid per proposal actually reviewed, so cutting proposals before an expensive block makes it cheaper.
- **Speed (S):** sets a block's stage time, which also grows with how many it reviews.
- **Quality (Q):** sets random scoring noise.
- **Diversity (D):** low D means scores lean toward elite schools and against novel ideas.
- **Shared blind spot:** each block TYPE adds one extra error per proposal per year. Every reviewer of that type repeats it; a different type has its own. This stands for a community's shared assumptions.

#### Mixing bonus (emergent, no special case)
Because `panelScore` averages every block's score, mixing mainstream and underrepresented reviewers on the same proposals cancels part of the bias, lowers noise, and averages out two independent blind spots. Two blocks of the same type only average away noise. Don't hard-code a bonus. Result: a mixed panel wins on Quality, but it can't beat Underrepresented Relevant Experts alone on Diversity (the Diversity ratios cap at 1).

### The editor is deliberately small (settled)
It was cut down so a new player can learn it in about a minute. Don't bring back the removed controls (four ports, two cut-offs, Second-chance, separate Random and Lottery, a claim-order field, typing in how many a line takes) or hide them behind an "Advanced" toggle without asking.

### Outputs of a reviewer block
Every reviewer block has two outputs and one slider, the **quality bar** (default 0.6). A high bar misses good work; a low one lets weak work through (idea 01).
- **Reviewed**: every proposal it scored.
- **Turned down**: only those with `panelScore` below the bar.

Sorting has NO cost, time or quality of its own. A block whose Reviewed output has no line shows a warning.

### Lines (connections)
Lines have NO stats of their own: no cost, no time, no quality. There are four types:
- **Best**: the highest `panelScore`s. It trusts the upstream block's judgment completely, so it magnifies both that block's accuracy and its bias.
- **Lottery**: a uniform random draw. From Reviewed, only proposals over the bar get a ticket. From the pool or Turned down, everyone does. It doesn't add the upstream block's bias.
- **Everyone**: no limit.
- **Try again next year**: see the subsection below.
- **Sizes, not numbers.** Players should think about the trade-off, not count proposals. A Best or Lottery line is **Few, Some (default) or Many**. The line settings have no explanatory note and no "from → to" subtitle (removed on purpose); the selected line is highlighted on the board. `lineLimit()` in `simulate.ts` is the only place a size becomes a number, from `schemeConfig.lineSizes`: out of the pool, 25 / 50 / 100 applications read; between reviewers, 2× / 4× / 8× the grant slots.
- **A Best or Lottery line into Funded has no size**: it fills `grantSlots`. The slots on the Funded block are the only count the player sets.
- If a line's size is more than what's available, it takes all of them.
- From the Application pool only Lottery and Everyone are allowed (nothing has been scored yet).

### Multiple lines in and out of a box
- **Fan-out**: several lines can leave the same output, and a proposal never travels down two of them. The picking order is fixed: Best, then Lottery, then Everyone, then Try again (`linesInPickOrder`). Two lines of the same type pick in the order they were drawn. Line settings explain this only when lines share an output.
- **Fan-in**: a block with several incoming lines reviews the union of all incoming proposals, with duplicates removed.
- **Graph rules**:
  - Must be acyclic when Try-again lines are ignored.
  - Must have at least one path from Application pool to Funded.
  - Every reviewer block needs at least one incoming line (Try-again lines don't count).
  - Enforce these when the player saves, with clear error messages.
- **Funded**: if more proposals arrive than `grantSlots`, fund the top `grantSlots` by `panelScore`. Proposals that were never scored (e.g. a Lottery line straight from the pool) rank below scored ones and are drawn at random among themselves.

### Yearly outputs (what the forecast and the outcome screens show; formulas in `simulate.ts`)
- **Cost ($):** the sum over blocks of cost per proposal × proposals reviewed. Saving is blocked if it exceeds budget left.
- **Time (weeks):** the longest path from Application pool to Funded (parallel branches take the max).
- **Quality (1–10):** how close the funded set comes to the best possible: 1 = no better than the pool average, 10 = the true best N.
- **Diversity (1–10):** how representative the funded set is of the applicant pool, by non-elite share and novelty. 10 = as varied as the people who applied. Random selection lands near 10; biased Best pipelines land lower.
- **Money** is stored in whole dollars and shown as "$32k". **Budget:** $15k start, $13k a year. That affords the starting scheme with a little left over; a longer expert shortlist (~$13–14k, Q ≈ 7.8) takes saving up.

### Forecast dialog
When the player presses Save scheme:
1. Validate the graph.
2. Run the simulation 20 times with fixed seeds for both the current scheme and the edited scheme.
3. Show the averages as "Now → After" for Speed, Cost, Quality and Diversity, plus "Budget left after this year" and "Proposals in limbo" (backlog).
4. Keep the existing dialog design (Keep editing / Confirm and return to hub; no text below the table).

### Public trust
Scenarios are the main driver. Delayed effects land when the next year starts; the outcome screen says how much came "from earlier choices" (and budget "from an earlier decision"), measured from the hub's numbers (`yearStart`). The scheme adds a small yearly drift from Quality and Diversity, capped at ±3 (`trustDrift()`).

### Edit Scheme UI
- **Settings live in the left sidebar** (settled), pinned below the block and line lists, which scroll if space is short. Never hide the lists while settings are open: adding a block selects it, so they'd vanish after every step. On phones the panel sits between the board and Save instead. On desktop the editor fills the window, and the board and sidebar scroll separately.
- Block palette: only the five reviewer blocks above. Application pool and Funded are fixed on the board.
- Clicking a line opens its settings: type, and Few / Some / Many (Best and Lottery lines that don't end at Funded).
- Clicking a block opens its settings: type, column, the quality bar slider, and the tooltip for the "Underrepresented" blocks.

### Resubmissions and limbo

**Why.** Real grant review has revise-and-resubmit, so the game should too. But a system that keeps deferring decisions leaves applicants waiting in limbo, and that should cost something. The game models this with ONE new line type whose loop always skips to next year. Within a single year the graph stays acyclic.

**Line type: Try again next year**
- Can only start from a reviewer block's **Turned down** output, and only go to the **Application pool**.
- Takes everyone turned down that no other line took.
- **Drawing:** a curved arrow back to the pool, dashed navy (#1e3a8a).
- **Cost:** no money or time this year. These proposals cost money again next year when reviewers score them again.

**Resubmitted proposals**
- A Try-again line adds 1 to the proposal's `resubmissions` and `yearsWaiting` and clears its scores so it's reviewed fresh. It is capped at `maxResubmissions` (2); a further attempt is auto-rejected (`autoRejected`).
- Funded wins: a proposal funded in the same year it was resubmitted never enters the backlog.
- At the start of next year, waiting proposals improve slightly (standing in for using feedback), and some drop out. Non-elite applicants drop out more often, because less-resourced applicants can't afford to wait as long. The rest join the new applications.
- Scenarios can shrink the pool through `applicantMultiplier` and `nonEliteMultiplier`.

**New tracked stats:** `backlog`, `avgWait`, `longestWait`, `droppedOut` (elite / non-elite), `resubmitSuccesses`, `autoRejected`, and `poolNonEliteShare` per year. Show `backlog` as "Proposals in limbo" in the forecast dialog, and on the hub only when it's above 0.

**Validation:** a Try-again line that doesn't start from Turned down, or doesn't end at the Application pool, is an error. The acyclic rule ignores these lines.

**Diversity interaction (intentional):** non-elite applicants drop out more often, so a scheme with lots of limbo slowly shrinks the non-elite share of the applicant pool. Diversity is still measured against that year's pool, so `poolNonEliteShare` is tracked year to year and shown in the "Applications are down" and "Early-career exodus" scenarios. Diverse reviewers can't fix a pool that has already lost its diverse applicants.

**Triggered scenarios** (`src/game/limboScenarios.ts`; thresholds and effects in config). Checked at the start of each year in priority order; each fires once per game unless noted.
1. **"Stuck in review"** (big backlog or long waits). A: clear the backlog by lottery, costing a little trust now and more back next year; unlocks "Trust is earned by responding". B: promise faster reviews, a small gain now; if the backlog is still big next year, a large loss, the scenario repeats once, and "A voice without a vote" unlocks.
2. **"Early-career exodus"** (many non-elite drop-outs). A: a paid fast track that lowers non-elite drop-out for 2 years. B: say nothing, and fewer non-elite applicants come next year.
3. **"Applications are down"** (backlog high 2 years running). A: delete all Try-again lines. B: stay the course, with fewer applicants from then on and a trust hit.
4. **"Resubmission success story"** (a reward: a resubmitted proposal was funded and was truly excellent). A: publicize, big trust gain. B: keep it quiet, small gain. Either way, unlocks "Feedback beats a flat no".

## Idea cards (14 total)

All 14 are in `src/content/ideas.ts`. Card text stays plain language with no author names. Each yearly scenario unlocks one card from the choice that responds; the limbo scenarios unlock 07, 09 and 14. "The messenger's dilemma" was dropped to keep 14.

| # | Card | Plain-language idea | Unlocked by | Source in the course (developer reference only) |
|---|---|---|---|---|
| 01 | Values are part of the science | Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most | falseAlarm | Douglas & Branch: argument from inductive risk, rejecting the value-free ideal |
| 02 | The pipeline promise | "Basic research always pays off later" is a hopeful assumption with little systematic evidence | budgetCut | Douglas & Branch: critique of the linear model |
| 03 | A fair lottery | When good proposals can't be reliably ranked, a random draw among those that clear a quality bar is honest | tieBreaker | Douglas & Branch, fn 16: modified lotteries |
| 04 | Freedom with responsibility | Researchers are responsible for the harms they can see coming, even in "pure" research | dualUse | Douglas & Branch: dual-use research, freedom from vs. with responsibility |
| 05 | What would change your mind? | A trustworthy expert can say what evidence would change their view | changeMind | Schipani, borrowing Douglas's test |
| 06 | Prestige isn't expertise | A panel judges better when people with different backgrounds can challenge each other | eliteExpose, donor | Longino via Santana & Lopez-Huertas: tempered equality of intellectual authority |
| 07 | Trust is earned by responding | Owning a mistake and explaining the fix builds trust that is deserved | auditError, stuckInReview | Schipani: responsiveness model of trust |
| 08 | Honest broker | Lay out the options instead of claiming the science dictates one policy | honestBroker | Schipani, citing Post & Bienzeisler |
| 09 | A voice without a vote | Input that can't change outcomes is only a gesture | publicVote, stuckInReview (broken promise) | Longino's responsiveness norm; tokenism (Santana & Lopez-Huertas) |
| 10 | Shared standards | Criticism only works when both sides answer to some agreed standards | sharedStandards | Longino's norm of shared public standards |
| 11 | Disagreement isn't failure | Reporting a split along with the evidence on each side can keep trust | splitPanel | Schipani: reporting disagreement |
| 12 | Taking only what's useful | Using a community's knowledge selectively, on your own terms, is taking, not including | localKnowledge | Santana & Lopez-Huertas: extraction / bounded recognition |
| 13 | Consensus isn't the only signal | Most science that matters for policy has no consensus yet | consensus | Schipani: limits of the consensus model |
| 14 | Feedback beats a flat no | Telling applicants why and letting them try again can find good work, if the wait doesn't drive them away | resubmissionSuccess | — |

## Scenarios

Every year brings one. Priority: a limbo scenario if one triggers, then a triggered story (the exposé), then the next yearly scenario in this game's seeded order (`storyScenarioFor(world, fired, seed)`). Each fires at most once. The 13 yearly scenarios live in `src/content/yearScenarios.ts`, each with an earliest year, costs, trust now and later, an idea, `answers` (which choice really responds: A in about half, B in the rest) and `effects`:
- `scheme`: a change to the player's scheme (`src/game/schemeChanges.ts`: swap in underrepresented reviewers, experts only (who then read a "Some" lottery, since they can't afford to read everyone), a lottery for the last step, a public vote before Funded).
- `income`: a budget change for the next few years (budgetCut: −$3k for 2 years).
- `applicants`: more applicants from outside the elite schools for a few years (localKnowledge).

budgetCut, donor, splitPanel, tieBreaker, falseAlarm, dualUse, changeMind, honestBroker, localKnowledge, publicVote, sharedStandards, consensus, auditError.

### The exposé (triggered)

**"Elite-schools exposé"** (`src/content/scenarios.ts`). It must grow out of the simulation, never a fixed number: it fires once, the first year from year 3 on when elite schools took ≥ 50% of the grants over the last 2 years (they send ~40% of applications). The headline, dek and chart print those real shares. The starting scheme (`DEFAULT_SCHEME`: the General Population reads every application, Relevant Experts read a "Few" shortlist, the best fill the 8 grants, ~$10.6k/yr) has a narrow final pick on purpose, about 56% elite, so the story breaks in most games; a player who already diversified never sees it.
- **A. Redesign the process** (−$4k): swaps the first mainstream expert block for its underrepresented twin (elite share falls to ~45%, diversity rises, quality holds), trust −2 now, +4 and +4 over the next two years. Unlocks idea 06.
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
- **Motifs:**
  - double rule under headers: a 1px line, a 3px gap, then a 1px line (not on Edit Scheme, where the board hides half of it: one line only)
  - hard offset shadows, e.g. `5px 5px 0 #111827` or `5px 5px 0 #c2410c`
  - slightly rotated stamps and newspaper clippings
  - dashed lines for advisory or lottery links
- **Accessibility:**
  - use real `<button>` and `<a>` elements
  - text contrast of at least 4.5:1
  - don't use emoji as icons; use simple stroke SVGs instead

## Mockups

The design canvas (Claude Design) is at https://claude.ai/artifact/MShRf3c3gLtEyFuQgczYfj. The **"Hub layout"** page is the current direction:
- `Hub.dc.html`: home
- `HScheme.dc.html`: Edit Scheme, with the forecast dialog
- `HSchemeForecast.dc.html`: the same screen with the dialog open
- `HHow.dc.html`: How to Play
- `HEvent.dc.html`: scenario
- `HResult.dc.html`: outcome

The canvas's other pages (Explorations, Swiss Grid flow, Research Journal flow) are earlier explorations. Use them only for reference. For example, the Research Journal flow has the final-results screen in this style (ignore its mission-select screen).

## Tech stack (settled)

- **Vite + React + TypeScript**, a static site deployed to **Netlify** (`netlify.toml`: build `npm run build`, publish `dist`).
- **No router.** Screens are a state machine (`screen` in state): title → hub → scenario → outcome → review → … → results. Edit Scheme and How to Play are hub sub-screens.
- **The game logic is pure TS with no React**, in `src/sim/` (simulation) and `src/game/` (reducer, state). React only renders state and dispatches actions through `useReducer`.
- **Seeded random numbers** (`src/sim/rng.ts`) so runs replay exactly. The Edit Scheme forecast simulates "now" and "after" with the same seed.
- **Content as typed data:** `src/content/scenarios.ts` and `src/content/ideas.ts`.
- **Styling:** plain CSS with the design tokens as custom properties in `src/styles/tokens.css`. No Tailwind.
- **Charts and the pipeline:** hand-drawn SVG, no chart library.
- **Save:** game state goes in `localStorage` (wrap it in try/catch).
- **Fonts:** Google Fonts `<link>` in `index.html`.
- **Tests:** Vitest. **All tests live in `tests/`**, mirroring `src/` (`tests/sim/`, `tests/game/`, shared helpers in `tests/helpers.ts`); never put test files next to the code. Vitest only looks in `tests/`. Mainly balance tests that play many automated runs, e.g. "always redesign" vs. "always say nothing", to check that the core asymmetry really holds.

## Open questions

- Contents of the Reviewers, Idea Collection and Newsroom pages, and of the final-results screen in the hub layout.
