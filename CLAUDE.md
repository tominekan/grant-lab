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
- **Lose condition:** public trust reaches 0 and the foundation closes. **Win:** finish 10 years. The final grade weighs stats according to the player's chosen mission.
- **Responding to criticism must not always cost trust.** A real redesign can dip public trust briefly but raises it over time. Saying nothing or making a token fix looks fine at first, then backfires later. This asymmetry is the core lesson of the game.

## Game loop

1. (Optional) Title screen → choose a mission: Fast & cheap / Reliable / Bold ideas / Fair & inclusive. The mission sets the scoring weights.
2. **Hub**: shows stats and menu. Tiles: Edit Scheme (large), Reviewers, Idea Collection, Newsroom, How to Play. The bottom bar previews the next scenario; **Next** starts it.
3. **Scenario** (full page): a newspaper clipping (fictional paper: "The Daily Ledger") with a small chart, then "What do you do?" and two choices with their costs. Effects stay hidden until the player chooses.
4. **Outcome** (full page): a stamp, the next-morning headline, changes to each stat, and often a **New idea unlocked** card. **Next** returns to the hub.
5. Repeat for 10 years, then show the final results: grade, rank, a public-trust chart over the 10 years, "same system, other missions" grades, and the idea collection.

The foundation's name in the mockups is "The Open Science Fund" (a placeholder).

## Scheme model

Every tunable number lives in ONE module, `src/sim/config.ts` (`schemeConfig`), so balancing never needs code changes.

### Core idea
Don't add up fixed stat scores. Each year, run a small simulation: generate proposals, send them through the player's graph of blocks and lines, and measure what actually got funded. A block's 1–10 stats are inputs to that simulation. A line is a rule about which proposals move on; it never carries its own quality score.

### Board layout (settled): column grid
- Blocks snap into **columns**: Application pool on the far left, Funded on the far right, and any number of reviewer columns in between. A column can hold any number of blocks.
- Ordinary lines only go **rightward**, to a later column, so same-year cycles can't be drawn. The only line that goes left is **Resubmit next year** (see below).
- The app does the layout; nothing is dragged freely. Lines are hand-drawn SVG curves between port dots.
- Connecting works by dragging from a port, or by clicking "Connect" on a port and picking a target from a list (keyboard- and phone-friendly).

### Proposals (generated each year)
- 200 proposals per year (config).
- Each has hidden values:
  - `trueQuality` ~ Normal(0.5, 0.15), clamped to [0, 1]
  - `novelty` ~ Uniform(0, 1)
  - `elite`: true for 40% (config), meaning "from one of the five elite schools"
- `trueQuality` does NOT depend on `elite`. Any advantage elite proposals get comes from reviewer bias, not from merit.
- Each proposal keeps a `scores[]` list and a `panelScore` = the average of every score it has received so far. Selection lines and flags always use `panelScore`.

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

UI tooltip for the "Underrepresented" blocks: "Reviewers from outside the usual elite institutions and from groups often left off review panels." They have the same accuracy (Q) as their mainstream counterparts. Their small cost and time premium comes from a smaller recruiting pool and from these reviewers often being overloaded with requests. Explain this in the tooltip so it doesn't read as "diversity is a burden."

#### How stats map to simulation parameters (all constants in config)
- **Cost (C)**: `costPerProposal = C × $20`. A block's yearly cost = costPerProposal × the number of proposals it actually reviews. This is how k matters: cutting proposals before an expensive block makes that block cheaper.
- **Speed (S)**: `baseWeeks = (11 − S) × 0.5`. Stage time = `baseWeeks × (0.5 + 0.5 × reviewed / 200)`.
- **Quality (Q)**: noise standard deviation = `0.30 × (11 − Q) / 10`. So Q 9 → 0.06 and Q 3 → 0.24.
- **Diversity (D)**: bias strength `b = 0.15 × (10 − D) / 9`.
- **Shared blind spot** (added after review of the spec): each block TYPE has its own blind spot, one extra error per proposal per year, `blindSpot[type] ~ Normal(0, blindSpotSD)` (config, default 0.08). Every reviewer of that type repeats the same blind spot for that proposal; a different type has an independent one. This stands for a community's shared assumptions.
- Each score:
  `score = trueQuality + Normal(0, noiseSD) + blindSpot[type] + b × (elite ? 1 : 0) − b × novelty`, then clamp to [0, 1].
  - Low-D blocks favor elite schools and penalize novel ideas.
  - High-D blocks show little of either bias.

#### Mixing bonus (emergent, no special case)
Because `panelScore` averages the scores from every block that reviewed a proposal, a scheme where mainstream AND underrepresented reviewers both score the same proposals partly cancels the mainstream bias, lowers the noise, and averages out two independent blind spots. Two blocks of the SAME type only average away noise; their blind spot stays. Don't hard-code a bonus; the averaging produces it.

What the model actually guarantees (and the tests check):
- Relevant Experts + Underrepresented Relevant Experts beats Relevant Experts alone on Quality AND Diversity.
- The mixed panel beats Underrepresented Relevant Experts alone on Quality.
- The mixed panel beats two Underrepresented Relevant Experts blocks in series on Quality (different backgrounds beat more of the same).
- It does NOT beat Underrepresented Relevant Experts alone on Diversity: a nearly unbiased block already funds a near-representative set, and the Diversity ratios cap at 1.

### Output ports on a reviewer block
Every reviewer block has these outputs:
- **All**: every proposal it reviewed, used with selection lines.
- **Flag ports**, based on `panelScore` and per-block cut-offs that the player can adjust in block settings:
  - **Accepted**: `panelScore ≥ acceptCut` (default 0.65)
  - **Needs Review**: between `rejectCut` (default 0.45) and `acceptCut`
  - **Rejected**: `panelScore < rejectCut`

Flags have NO cost, time or quality of their own. They only sort proposals into groups. Needs Review exists to route proposals to another block, which naturally adds a stage and therefore time. If the Needs Review or Accepted port has no line attached, treat those proposals as rejected and show a warning on the block.

### Lines (connections)
Lines have NO stats of their own: no cost, no time, no quality.
- **Top k**: the k proposals with the highest `panelScore` from the source port. Effect: it trusts the upstream block's judgment completely, so it magnifies both that block's accuracy and its bias.
- **Random k**: a uniform random sample of k proposals. Effect: it passes the input along as is. It can't make the pool better or more diverse than it was, but it doesn't add the upstream block's bias.
- **Lottery k**: Random k restricted to proposals with `panelScore ≥ acceptCut` of the source block.
- **Pass all**: every proposal from the port, e.g. Accepted → next block.
- **Second-chance pool** (replaces "Bottom k"): only allowed from a Rejected port, and only to a different reviewer block. It sends a Random k sample of the rejected proposals for a fresh look.
- **Resubmit next year**: see the subsection below.
- If k is larger than the number available, the line takes all of them.
- From the Application pool only Random k and Pass all are allowed (pool proposals have no scores yet).

### Multiple lines in and out of a box
- **Fan-out**: several lines can leave the same port. They take proposals in a fixed order shown on the line as a badge (①, ②…). Each line takes from whatever is still unclaimed, so a proposal never travels down two lines from the same port.
- **Fan-in**: a block with several incoming lines reviews the union of all incoming proposals, with duplicates removed.
- **Graph rules**:
  - Must be acyclic when Resubmit lines are ignored.
  - Must have at least one path from Application pool to Funded.
  - Every reviewer block needs at least one incoming line (Resubmit lines don't count).
  - Enforce these when the player saves, with clear error messages.
- **Funded**: if more proposals arrive than `grantSlots`, fund the top `grantSlots` by `panelScore` and show "N proposals over capacity" in the forecast. Proposals that were never scored (e.g. a Random k line straight from the pool) rank below scored ones and are drawn at random among themselves.

### Yearly outputs (what the forecast and the outcome screens show)
- **Cost ($)**: sum over all blocks of costPerProposal × proposals reviewed. Shown in dollars. Saving is blocked if this exceeds budget left. The 1–10 display: `C = clamp(round(cost / budget × 10), 1, 10)`.
- **Time (weeks)**: the longest path from Application pool to Funded, adding stage times along each path (parallel branches → take the max). Speed display: `S = clamp(round(10 − (weeks − 2) / 2), 1, 10)`.
- **Quality**: `1 + 9 × (meanQ(funded) − meanQ(pool)) / (meanQ(best N in pool) − meanQ(pool))`, clamped to 1–10, where N = number funded.
- **Diversity (representativeness)**: compare the funded set to the applicant pool:
  - `instRatio = min(1, nonEliteShare(funded) / nonEliteShare(pool))`
  - `novRatio = min(1, meanNovelty(funded) / meanNovelty(pool))`
  - `D = 1 + 9 × (0.5 × instRatio + 0.5 × novRatio)`
  - So 10 means "the funded grants are as varied as the people who applied." Random selection lands near 10 by design; biased Top-k pipelines land lower.
- **Budget units:** all money is stored in whole dollars and displayed as "$32k". **Budget (set):** `startingBudget` $12k and `yearlyIncome` $10k. A sweep of every 1–2 block chain scheme showed Quality levels off around 8 by ~$14k/yr. $10k affords the default scheme (Q≈6, D≈8) or a smart triage scheme (Q≈7.5, D≈9). Reaching Q≥8 needs ~$14–20k, so it takes saving up, and scenario costs ($2–4k) are felt.

### Forecast dialog
When the player presses Save scheme:
1. Validate the graph.
2. Run the simulation 20 times with fixed seeds for both the current scheme and the edited scheme.
3. Show the averages as "Now → After" for Speed, Cost, Quality and Diversity, plus "Budget left after this year" and "Proposals in limbo" (backlog).
4. Keep the existing dialog design (Keep editing / Confirm and return to hub; no text below the table).

### Public trust
Scenarios are still the main driver of public trust. As a small yearly drift (config, default ±3 max): `Δtrust = 0.3 × (Quality − 5) + 0.3 × (Diversity − 5)`, rounded.

### Edit Scheme UI changes
- Block palette: only the five reviewer blocks above. Application pool and Funded are fixed on the board.
- Reviewer blocks show three small output port dots (Accepted / Needs Review / Rejected) plus an "All" handle.
- Clicking a line opens its settings: type (Top k / Random k / Lottery k / Pass all / Second-chance / Resubmit next year), k with a −/+ control, and the fan-out order badge.
- Clicking a block opens its settings: acceptCut and rejectCut sliders, and the tooltip for the "Underrepresented" blocks.

### Resubmissions and limbo

**Why.** Real grant review has revise-and-resubmit, so the game should too. But a system that keeps deferring decisions leaves applicants waiting in limbo, and that should cost something. The game models this with ONE new line type whose loop always skips to next year. Within a single year the graph stays acyclic.

**New line type: Resubmit next year**
- Can only start from a reviewer block's **Needs Review** or **Rejected** port.
- Can only go to the **Application pool**.
- Takes **Pass all** or **Random k** from its port.
- **Fan-out:** it can share a port with other lines and follows the same claim order (①, ②…).
- **Drawing:** a curved arrow back to the pool, dashed navy (#1e3a8a), labeled "next year" in italics.
- **Cost:** no money or time this year. Resubmitted proposals cost money again next year when reviewers score them again.

**Resubmitted proposals**
- Each proposal tracks `resubmissions` (starts at 0) and `yearsWaiting` (starts at 0).
- When a proposal goes down a Resubmit line: `resubmissions += 1`, `yearsWaiting += 1`, and its `scores[]` and `panelScore` are cleared so it gets reviewed fresh.
- **Cap:** at most `maxResubmissions = 2` resubmissions. A third attempt sends it to Rejected automatically and counts it in `autoRejected`.
- A proposal that is funded in the same year it was also sent down a Resubmit line counts as funded and never enters the backlog.
- At the start of next year, before review, each waiting proposal goes through:
  - **Improvement:** `trueQuality += 0.05`, clamped to 1 (stands in for using reviewer feedback).
  - **Drop-out:** it leaves the game with probability `dropOut`: 0.20 for elite, 0.35 for non-elite (less-resourced applicants can't afford to wait as long).
- Proposals that remain join that year's application pool alongside the new ones.
- **Pool size:** fresh proposals per year = `200 × applicantMultiplier`, split 40/60 elite/non-elite, with the non-elite part also multiplied by `nonEliteMultiplier`. Both start at 1.0 and can be changed by scenarios.

**New tracked stats:** `backlog`, `avgWait`, `longestWait`, `droppedOut` (elite / non-elite), `resubmitSuccesses`, `autoRejected`, and `poolNonEliteShare` per year. Show `backlog` as "Proposals in limbo" in the forecast dialog, and on the hub only when it's above 0.

**Validation:** a Resubmit line that doesn't start from Needs Review or Rejected, or doesn't end at the Application pool, is an error. The acyclic rule ignores Resubmit lines.

**Diversity interaction (intentional):** non-elite applicants drop out more often, so a scheme with lots of limbo slowly shrinks the non-elite share of the applicant pool. Diversity is still measured against that year's pool, so `poolNonEliteShare` is tracked year to year and shown in the "Applications are down" and "Early-career exodus" scenarios. Diverse reviewers can't fix a pool that has already lost its diverse applicants.

**Triggered scenarios** (in `src/game/limboScenarios.ts`). Checked at the start of each year, in priority order. Each fires at most once per game unless noted. Two choices each.
1. **"Stuck in review"** — trigger: `backlog ≥ 60` OR `longestWait ≥ 2`. The Daily Ledger reports researchers waiting years for an answer.
   - A. "Clear the backlog by lottery" (−$3k): fund 3 at random from the backlog, then cut the backlog in half. Public trust −1 now, +4 next year. Unlocks "Trust is earned by responding".
   - B. "Promise faster reviews" ($0): public trust +2 now. If the backlog is still ≥ 60 next year, public trust −8, the scenario repeats (once), and "A voice without a vote" unlocks ("promising to listen isn't listening").
2. **"Early-career exodus"** — trigger: non-elite drop-outs ≥ 15 in a single year. A promising young researcher leaves science for industry after two rejections.
   - A. "Give first-time applicants a fast track" (−$2k): proposals with `resubmissions ≥ 1` skip the cap this year, and non-elite `dropOut` is 0.25 for 2 years.
   - B. "Say nothing" ($0): `nonEliteMultiplier` = 0.8 next year.
3. **"Applications are down"** — trigger: `backlog ≥ 40` for 2 years in a row. Fewer people bother to apply.
   - A. "Simplify and shorten the process" (no cost): delete all Resubmit lines; the backlog gets a single decision this year.
   - B. "Stay the course" ($0): `applicantMultiplier = 0.85` from now on, and public trust −3.
4. **"Resubmission success story"** (a reward) — trigger: last year a resubmitted proposal was funded AND its `trueQuality ≥ 0.8`. A project rejected twice produces a major result.
   - A. "Publicize your feedback process": public trust +5.
   - B. "Keep it quiet": public trust +1.
   - Either way, unlocks **"Feedback beats a flat no"**.

## Idea cards (14 total)

Seven are designed: the six numbered cards plus "Feedback beats a flat no". Eight are listed as **proposed**; one of them will be dropped so the total stays 14. Card text stays plain language with no author names.

| # | Card | Plain-language idea | Source in the course (developer reference only) |
|---|---|---|---|
| 01 | Values are part of the science | Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most | Douglas & Branch: argument from inductive risk, rejecting the value-free ideal |
| 03 | A fair lottery | When good proposals can't be reliably ranked, a random draw among those that clear a quality bar is honest | Douglas & Branch, fn 16: modified lotteries for curiosity-driven research |
| 06 | Prestige isn't expertise | A panel judges better when people with different backgrounds can challenge each other, and when authority comes from knowing the subject, not where you work | Longino via Santana & Lopez-Huertas: tempered equality of intellectual authority; social objectivity |
| 07 | Trust is earned by responding | Owning a mistake and explaining the fix builds trust that is deserved | Schipani: responsiveness model of trust |
| 09 | A voice without a vote | Input that can't change outcomes is only a gesture | Longino's responsiveness-to-criticism norm; tokenism and bounded recognition (Santana & Lopez-Huertas) |
| 11 | Disagreement isn't failure | Reporting a split along with the evidence on each side can keep trust | Schipani: reporting disagreement framed by scientific process |
| — | Feedback beats a flat no | Telling applicants why and letting them try again can find good work a single yes/no would miss — but only if the wait doesn't drive them away | Unlocked by "Resubmission success story". Replaces one proposed card (which one is still open) so the total stays 14 |
| — | *Proposed:* The pipeline promise | "Basic research always pays off later" is an assumption with little systematic evidence behind it | Douglas & Branch: critique of the linear model |
| — | *Proposed:* Freedom with responsibility | Researchers are responsible for the foreseeable impacts of their work, even in "pure" research | Douglas & Branch: dual-use research, freedom from vs. with responsibility |
| — | *Proposed:* What would change your mind? | A trustworthy expert can say what evidence would change their view | Schipani, borrowing Douglas's test |
| — | *Proposed:* Honest broker | Lay out the options instead of claiming the science dictates the policy | Schipani, citing Post & Bienzeisler |
| — | *Proposed:* Shared standards | Criticism only works when both sides answer to some agreed standards, and those can be local | Longino's norm of shared public standards (Santana & Lopez-Huertas) |
| — | *Proposed:* Taking only what's useful | Using a community's knowledge selectively, on your own terms, is extraction, not inclusion | Santana & Lopez-Huertas: extraction / bounded recognition |
| — | *Proposed:* Consensus isn't the only signal | Most science that matters for policy has no consensus yet; how scientists respond to evidence matters too | Schipani: limits of the consensus model |
| — | *Proposed:* The messenger's dilemma | Whoever reports science also has to weigh the harms of getting it wrong | Schipani: second-order inductive risk |

## Example scenario (designed)

**Year 3, "Elite-schools exposé."** 80% of last year's grants went to five elite universities, and five of the seven committee members come from those schools.
- **A. Redesign the process** (−$4k): bring in outside reviewers and publish what went wrong.
  - Outcome: public trust drops 72 → 70 now and is expected to reach about 78 by year 5. Diversity of ideas rises from D to C. Unlocks idea 06.
- **B. Say nothing** ($0): the outcome isn't designed yet. Public trust should hold at first, then drain as the pattern repeats.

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
  - double rule under headers: a 1px line, a 3px gap, then a 1px line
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

The canvas's other pages (Explorations, Swiss Grid flow, Research Journal flow) are earlier explorations. Use them only for reference. For example, the Research Journal flow has the mission-select screen and the final-results screen in this style.

## Tech stack (settled)

- **Vite + React + TypeScript**, a static site deployed to **Netlify** (`netlify.toml`: build `npm run build`, publish `dist`).
- **No router.** Screens are a state machine (`screen` in state): title → hub → scenario → outcome → … → results. Edit Scheme and How to Play are hub sub-screens.
- **The game logic is pure TS with no React**, in `src/sim/` (simulation) and `src/game/` (reducer, state). React only renders state and dispatches actions through `useReducer`.
- **Seeded random numbers** (`src/sim/rng.ts`) so runs replay exactly. The Edit Scheme forecast simulates "now" and "after" with the same seed.
- **Content as typed data:** `src/content/scenarios.ts` and `src/content/ideas.ts`.
- **Styling:** plain CSS with the design tokens as custom properties in `src/styles/tokens.css`. No Tailwind.
- **Charts and the pipeline:** hand-drawn SVG, no chart library.
- **Save:** game state goes in `localStorage` (wrap it in try/catch).
- **Fonts:** Google Fonts `<link>` in `index.html`.
- **Tests:** Vitest. Mainly balance tests that play many automated runs, e.g. "always redesign" vs. "always say nothing", to check that the core asymmetry really holds.

## Open questions

- Outcomes for "Say nothing" and for the remaining scenarios.
- Contents of the Reviewers, Idea Collection and Newsroom pages, and of the final-results screen in the hub layout.
- Which proposed idea card "Feedback beats a flat no" replaces.
- The new block palette drops Review committee, Journalists, Affected community, the citizen jury and side links. The Year 3 exposé (seven-person committee) and idea 09 ("advises, no vote") relied on them; rework them or bring them back as scenario-driven add-ons.
- Scenario list: there are 10 years, so about 10 scenarios. Each should hit at least one idea card.
