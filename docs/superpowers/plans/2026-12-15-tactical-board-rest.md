# Tactical Board, Plan 3: Home, Track record, Method, Report, Demo guide

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the remaining pages (spec §7.3–7.7) the Tactical board's tokens, type and components, and remove the components only the old pages used.

**Architecture:** Home reuses the board's `MapCanvas` and `FindingView` (with `animate={false}`) to show a still of the last match's top finding. Track record, Method and the Demo guide become plain document pages (one shared stylesheet, `src/pages/pages.css`): space, surface steps and hairlines, no cards. The print report draws every spot on `MapCanvas` with its round count, and a paper stylesheet turns the page black on white. `LabelBadge` becomes the label's map shape plus its name, so every page shows a label the way the map does.

**Spec:** `docs/superpowers/specs/2026-12-14-tactical-board-design.md` §7.3–7.7, plus §6 (visual system), §9 (accessibility) and §11 (checks). Plans 1 and 2's Global Constraints apply unchanged.

## Global Constraints

- Everything in Plans 1 and 2's Global Constraints (licence, branch, tokens, type, corner cut, polish rules, spacing, copy, Aditya's design checklist).
- Home layout chosen 15 Dec from three mockups (`.superpowers/brainstorm/home-options/`, git-ignored): option A (words and buttons on the left, the finding on the map on the right) with option C's round strip under the finding.
- No card grid and no big-number header (§3 anti-goals): Track record's stat tiles and Method's three finding boxes go.
- Labels are shapes as on the Before map: *Their habit* a filled yellow diamond, *Standard* a hollow diamond, *Too few rounds* a dashed hollow diamond. No pills: only portraits and dots are round (§6 Corner cut).
- Charts use tokens only (no hard-coded hex colours). Yellow keeps its one meaning (habit / readable), so hits and misses on Track record are told apart by shape and by `--t1` / `--t2`, not by yellow.
- Print: black on white, minimap in greyscale, one A4 page per map, the round count on every spot; habit spots get a black outline and a dark hatched fill.

## Review Focus

1. **The last match has no finding** (a clean match): Home still shows the map and says "No spot was used in 3 or more rounds of a half in our last match." No empty ring is drawn. → Task 1 test `home: clean last match`.
2. **Home with `?state=loading|error|empty`**: loading shows the still map's skeleton square, error the `ErrorBox` with retry, empty the clean-match sentence. The two buttons work in every state. → Task 1 e2e.
3. **Scatter domain**: one point at 0.95 actual: both axes run to 1.0 (never past 100 %), and the point is inside the frame. → Task 2 unit test.
4. **Print**: `map=all` gives one `.report-page` per map with games, each ending in a page break; every spot mark shows its round count; nothing from the top bar or footer prints. → Task 4 e2e under `emulateMedia({ media: 'print' })`.
5. **No sideways scroll at 390 px** on every page of this plan. → Task 5 e2e.

---

### Task 1: Home

**Files:** Rewrite `src/pages/Home.tsx`; create `src/pages/pages.css`, `e2e/pages.spec.ts`; modify `e2e/walkthrough.spec.ts`.

- `lastMatch(index)`: the match with the latest date. The page loads it with `useJson`, takes `buildFindings(match)[0]`.
- Left column: `h1` "Cold Read shows where a team gets readable, round by round, with the rounds behind every claim."; buttons **Review our last match** (`/after?match={id}`, primary, cut corner) and **Scout an opponent** (`/before`).
- Right column: `MapCanvas` (max 520 px) with `FindingView animate={false}`, then the caption "{name} ({agent}) held|set up at {spot} in {n} of {of} {side} rounds of the {first|second} half.", the round strip (every round of that half; counted rounds yellow with the number in `--bg`; `aria-hidden`, the sentence carries the numbers), and the meta line "Last match · {map} vs {opponent} · {date} · {score}".
- Under 1000 px: one column, words first.
- [ ] e2e: `home: finding still` (dots with class `hit` = the strip's yellow cells = the number in the sentence); `home: buttons` (Review goes to `/after?match=demo-m5`; Scout to `/before`); `home: clean last match` (`?state=empty` → the clean-match sentence, no `.ring`).
- [ ] Implement, run, commit "Home: the last match's top finding on the map, two actions".

### Task 2: Track record

**Files:** Rewrite `src/pages/TrackRecord.tsx`, `Scatter` in `src/components/Charts.tsx`; delete `LineChart`, `ForestChart`; tests in `tests/lib.test.ts`, `e2e/pages.spec.ts`.

- Header and one sentence: "{hits} of {total} predictions held up across {n} matches." then how it was tested and the hit rule.
- Two columns at 1100 px and wider: the match table (left), the square scatter (right, 400 px); one column below.
- Table: one row per match (opponent, map, date, predictions, hits, misses). The first cell is a button with `aria-expanded`; expanding shows every prediction: text, side, label shape, predicted and actual as two short bars with their percentages, and the word "hit" or "miss".
- `scatterDomain(points)`: 0 to the largest share plus 0.05, rounded up to the next 0.1, capped at 1. Both axes use it; a 45° line marks a perfect prediction; the ±10 point band is shaded faintly. Hits: filled `--t1` circles; misses: `--t2` crosses.
- [ ] Unit: `scatterDomain` (0.62 → 0.7, 0.95 → 1, empty → 0.1). e2e: `track: scatter inside its frame` (every point's box inside the plot rectangle); `track: expand a match` (button → `aria-expanded="true"`, rows with "hit"/"miss").
- [ ] Implement, run, commit "Track record: match table with expandable predictions, square scatter".

### Task 3: Method

**Files:** Rewrite `src/pages/Methodology.tsx`; create `src/components/IntervalBar.tsx`; restyle `LabelBadge` in `src/components/ui.tsx`.

- One column, `max-width: 68ch`: How it works (ordered steps) · What each label means (label shape + rule) · Tested findings (title, value, interval, an `IntervalBar`, detail; the reuse finding gets two short bars, observed vs league; status line when figures are pending) · Tested and dropped (name, result, `IntervalBar` when it has numbers) · The data behind it (`dl`) · Limitations · What changed (the §8.1 category move).
- `IntervalBar({ lo, hi, point, bar?, max })`: an SVG line from lo to hi, a dot at the point, a dashed tick at the pre-set bar; scale 0 to `max` shared by every bar on the page; `role="img"` with the numbers in its label.
- [ ] e2e: `method: one column` (main column width ≤ 68ch + padding; each finding with numbers has one interval bar).
- [ ] Implement, run, commit "Method: one column, interval bars, label shapes".

### Task 4: Scouting report (print)

**Files:** Rewrite `src/pages/Report.tsx`; create `src/pages/report.css`; modify `src/components/Help.tsx` (drop `BeforeLegend`), `src/styles.css` (old print rules); delete `MapView`, `SpotMarker`, `Legends`, `Pickers`, `MapSchematic`, `Popover`, `src/lib/maps.ts` only if unused.

- The opponent and map come from the top bar (it already offers "All maps" on `/report`); the in-page pickers go. A **Print this brief** button stays.
- Each sheet: heading, meta line, two maps (Defence, Attack) on `MapCanvas`, each spot a label-shaped mark with its round count beside it; a one-line key; Their habits table; Operator and Standard side by side; games behind the page; footer line.
- `@media print`: white page, black text, minimap `grayscale(1) contrast(1.2)` without darkening; habit marks `#000` outline + hatched fill (`repeating-linear-gradient` of black stripes); `.report-page` breaks after; `@page A4`.
- [ ] e2e: `report: print layout` (print media: 3 pages for `map=all`, each with two maps, every mark has a number, the top bar is hidden); check one page as a greyscale PDF (`page.pdf`) by eye.
- [ ] Implement, run, commit "Scouting report: board maps, round count on every spot, paper stylesheet".

### Task 5: Demo guide, old styles, checks

**Files:** Rewrite `src/pages/DemoGuide.tsx`; prune `src/styles.css`; `e2e/pages.spec.ts`.

- Sections: every opponent × map × side; every utility (with Setup / Used for Sentinel) per side; filter recipes using today's parameters (`cat`, `use`, `player`, `agent`, `time`, `view`, `spot`); every match with its halves, a round view and a finding; every report; Method and Track record; loading / error / empty for every page including Home. Linked only from the footer (already so).
- Remove every rule in `styles.css` that no source file uses any more.
- [ ] e2e: `no sideways scroll at 390 px` on `/`, `/track-record`, `/methodology`, `/report`, `/demo`.
- [ ] Run `npm test`, `npm run build`, `npx playwright test`, Python tests; Impeccable detect at 1440 × 900 and 390 × 844 on every page of this plan; screenshots at 1440, 1024, 390 reviewed against §3's anti-goals.
- [ ] Commit "Demo guide on the new tokens; old styles removed".
