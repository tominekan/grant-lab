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

## Scheme builder

The scheme is a pipeline of blocks connected by selection rules.

**Layout (settled): constrained stage list, not a free-form canvas.** The scheme is a vertical list: Source → Stage 1 → Stage 2 → … → Fund.
- A stage is one panel. It holds any number of reviewer types, each with a headcount (e.g. "Science experts ×3"), and they all score the same proposals. Their scores are combined.
- "+ Add stage" makes the chain longer, with no limit.
- Each gap between stages has one selection rule (Random/Top/Lottery k). Each k must be ≤ the number coming in, and the −/+ control enforces this.
- Side links ("audited by Journalists", "Community advises, no vote") attach to a stage as labels, not drawn lines.
- Every action is a real button, so it's keyboard- and phone-friendly. No branches, merges or cycles.
- Possible later extension: parallel tracks as columns within a stage.

- **Sources:** Application pool, Paper database
- **Reviewers:** Science experts, Relevant experts, Review committee, General public, Affected community, Journalists
- **Selection rules (connections):** Random k, Top k, Lottery k. The player clicks a connection to set k with a −/+ control.
- Side links such as "audits" (Journalists) or "advises, no vote" (Community) are dashed lines.
- Every block has a yearly cost.
- Some blocks start locked, e.g. Citizen jury unlocks in year 5.

### Simulation (recommended approach)

Prefer an emergent simulation over hand-set weights. Generate about 200 proposals per year, each with hidden attributes: true quality, novelty, field, and institution prestige. Give each reviewer type noise and biases. For example:
- experts lean toward prestige
- committees penalize novelty
- the public is noisy but holds different values

Speed, cost, quality and diversity then come out of what actually gets funded. The numbers in the mockups are placeholders.

## Idea cards (14 total)

The six below are designed. The other eight are **proposed** ideas to build out. Card text stays plain language with no author names.

| # | Card | Plain-language idea | Source in the course (developer reference only) |
|---|---|---|---|
| 01 | Values are part of the science | Deciding what counts as "good enough" evidence is always a choice about which mistakes matter most | Douglas & Branch: argument from inductive risk, rejecting the value-free ideal |
| 03 | A fair lottery | When good proposals can't be reliably ranked, a random draw among those that clear a quality bar is honest | Douglas & Branch, fn 16: modified lotteries for curiosity-driven research |
| 06 | Prestige isn't expertise | A panel judges better when people with different backgrounds can challenge each other, and when authority comes from knowing the subject, not where you work | Longino via Santana & Lopez-Huertas: tempered equality of intellectual authority; social objectivity |
| 07 | Trust is earned by responding | Owning a mistake and explaining the fix builds trust that is deserved | Schipani: responsiveness model of trust |
| 09 | A voice without a vote | Input that can't change outcomes is only a gesture | Longino's responsiveness-to-criticism norm; tokenism and bounded recognition (Santana & Lopez-Huertas) |
| 11 | Disagreement isn't failure | Reporting a split along with the evidence on each side can keep trust | Schipani: reporting disagreement framed by scientific process |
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
- Scenario list: there are 10 years, so about 10 scenarios. Each should hit at least one idea card.
