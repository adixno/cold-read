# Tactical Board, Plan 2: Before the match

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Before the match on the Tactical board (map · filters column · side panel), with the rounds behind every spot drawn on the map, on demo data and local real data.

**Architecture:** Each spot's casts gain the position the player stood at and the sentinel `use` (§8.5), emitted by both the ingest and the demo generator. The page reuses Plan 1's board (`Board`, `MapCanvas`, `Ring`, `stackLabels`) and adds three small map layers (spot marks, league discs, rounds behind a spot). Filtering stays in `src/lib/filters.ts`, extended for the Setup/Used split and per-option round counts.

**Tech Stack:** React 19, Vite 8, TypeScript 7, react-router-dom 7, Vitest 5, Playwright 1.66, Python 3 (stdlib + zstandard).

**Spec:** `docs/superpowers/specs/2026-12-14-tactical-board-design.md` (§7.2, §8.5, plus §6 and §9 for everything on the page). Plan 1: `docs/superpowers/plans/2026-12-14-tactical-board-after.md` (its Global Constraints apply here unchanged).

**Out of scope:** Track record, Method, Report, Home, Demo guide and print (§7.3–7.7) → Plan 3. The Report page keeps working on the new `SpotCast` fields without layout changes.

## Global Constraints

- Everything in Plan 1's Global Constraints (licence, branch, motion, tokens, type, corner cut, polish rules, copy).
- Yellow (`--read`) on this page means *Their habit* and nothing else.
- Spot positions are "where the player stood when they used it"; the page says so once, under the map.
- Labels come from the data (`Spot.label`); the front end never computes a label.
- Every filter option shows the rounds that remain if it is chosen; an option that would leave 0 rounds is disabled (§7.2).
- Real data only via `/local/`; screenshots of real data only into `~/stl-derived/mockups/`.
- Layout chosen 15 Dec from three mockups (`.superpowers/brainstorm/before-options/`): option A (map · filters column · side panel) with option B's two comparison bars in each spot row.
- Spacing (Aditya, 15 Dec: the old pages feel compressed): a 4 px scale; 28 px between the board's columns and between sections; list rows at least 12 px vertical padding; 18 px above each filter group heading; body text 15 px, no line of secondary text under 13 px. Nothing is tightened to fit more on screen: if it doesn't fit, it scrolls inside its panel.
- Aditya's design checklist (memory `design-anti-ai-patterns`): no gradients, glass, glows, sparkle or generic icon sets, card grids, badges above headings, buzzword copy or emoji; buttons name the action; full keyboard use; distinct surface steps in the dark theme.

## Review Focus

1. **A spot cast with no position** (`x: null`, or an old real file ingested before this plan with no `x`): the cast still counts in the list and the round count, but no dot is drawn, and nothing appears at the map centre. → Task 3 test `spot rounds: skips casts without a position`.
2. **An opponent with no games on the chosen map**, reached by URL (`?opp=x&map=abyss`): the map is disabled in the picker; the page shows "No earlier games for {opponent} on {map}." instead of crashing on a missing file. → Task 4 e2e `before: map with no games`.
3. **All rounds of a spot at one point** (ring radius 0): the ring still draws at 12 px, and the labels merge into one list instead of overlapping. → Task 3 test `spot rounds: identical points`.
4. **A URL filter that matches nothing** (`?player=Nobody`): the page shows the empty sentence and a **Reset filters** button; the map shows no marks; nothing scrolls sideways. → Task 4 e2e `before: filters leave nothing`.
5. **A spot with many rounds** (30+ across 8 games): every dot is drawn and labelled "G3 R14" in merged lists, and the side panel row still fits on one line at 390 px. → Task 3 test `spot rounds: 32 rounds`, Task 4 e2e `before: no sideways scroll at 390 px`.

---

### Task 1: Spot casts carry position and use

**Files:**
- Modify: `src/types.ts`, `scripts/ingest.py`, `scripts/test_ingest.py`, `scripts/generate-mock.mjs` (`buildScouting`), regenerated `public/data/scouting/*.json`, `tests/demo-plausibility.test.ts`, `docs/DATA_CONTRACT.md`

**Interfaces:**
- Produces: `SpotCast` gains `x: number | null; y: number | null; use?: Use` (`use` only on sentinel casts).
- Produces: demo scouting spots sit on real callouts on the floor of their side (reuse `matchSpots`'s `md.attackSide` / `md.defenceSide`), each cast jittered around its spot with `jitterOnFloor(map, x, y, rnd)` from `scripts/floor.mjs`; sentinel casts get `use` (`'setup'` for about 85 % of casts, `'used'` otherwise, abilities from the same agent's kit).
- Produces: the demo `index.json` lists every map in `src/data/maps/` (§8.6); maps without demo games get `gamesOnMap: 0` for every opponent, so the picker can show them disabled.

- [ ] **Step 1: Write the failing tests.** `scripts/test_ingest.py`: `spot_cast(c, game_no)` (new pure helper, extracted from the dict built in `build_spots`) returns `x`, `y` rounded to 4 places from the cast, and `use == use_of(c['aid'])` for a sentinel cast, no `use` key otherwise. `tests/demo-plausibility.test.ts`: every demo scouting cast has numeric `x`, `y` and is `onFloor`; every sentinel cast has `use`; every spot's `x, y` is `onFloor`; `index.json` lists every map file in `src/data/maps/` and at least one has 0 games for every opponent.
- [ ] **Step 2: Run** `python3 -I -m unittest discover -s scripts -p "test_*.py"` and `npx vitest run tests/demo-plausibility.test.ts` → both FAIL.
- [ ] **Step 3: Implement** the type change, `spot_cast` (used by `build_spots`), and the generator change; run `npm run mock`. Update the spot-cast section of `docs/DATA_CONTRACT.md` with the three fields.
- [ ] **Step 4: Run** both test commands, then `npx vitest run && npx tsc -b --noEmit` → PASS.
- [ ] **Step 5: Re-run the ingest** in the background (`python3 -I -u scripts/ingest.py`) and check one real scouting file in `~/stl-derived/data/scouting/`: every cast has `x`, `y`; sentinel casts have `use`.
- [ ] **Step 6: Commit** `git add src/types.ts scripts public/data tests docs/DATA_CONTRACT.md && git commit -m "Spot casts carry where the player stood and the sentinel use"`.

### Task 2: Filters for the Before column

**Files:**
- Modify: `src/lib/filters.ts`, `tests/lib.test.ts`

**Interfaces:**
- Produces: `Filters` gains `use: Use | 'all'` (applies only when `category === 'sentinel'`); `DEFAULT_FILTERS.use = 'all'`. URL param `use`.
- Produces: `facetOptions` returns, in addition, `categories: Record<Category, number>` (rounds remaining per category with the other filters applied) and `uses: Record<Use, number>`. Counts are **distinct (game, round) pairs**, not casts, because the label says "rounds".
- Unchanged: `filterSpots`, `sortByImportance`, `parseTimes`. `timeProfile` is deleted (its chart is not on the new page); delete it and its tests.

- [ ] **Step 1: Write the failing tests** in `tests/lib.test.ts` on a fixture of two sentinel spots (one with 3 `setup` casts in rounds G1R1–R3, one with 2 `used` casts in G1R1 and G1R4) and one smoke spot (1 cast): `use: 'setup'` keeps only the first spot; `facetOptions(...).uses` is `{ setup: 3, used: 2 }`; `categories.sentinel` is `4` (distinct rounds G1R1–R4), `categories.smoke` is `1`; a player filter that matches nobody gives every count `0`.
- [ ] **Step 2: Run** `npx vitest run tests/lib.test.ts` → FAIL.
- [ ] **Step 3: Implement** in `filters.ts` (`castOk` gains the `use` check and a `'use'` skip key).
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b --noEmit` → PASS.
- [ ] **Step 5: Commit** `git commit -am "Filters: sentinel setup/used, round counts per option"`.

### Task 3: Map layers for spots

**Files:**
- Create: `src/before/SpotMarks.tsx`, `src/before/SpotRounds.tsx`, `src/before/before.css`, `tests/before-map.test.tsx`

**Interfaces:**
- Consumes: `useMapSize()`, `Ring`, `ringGeometry` (`src/board/Ring.tsx`), `stackLabels` (`src/board/relax.ts`), `FilteredSpot` (Task 2).
- Produces: `SpotMarks({ spots, selectedId, onSelect, layer }: { spots: FilteredSpot[]; selectedId: string | null; onSelect(id: string): void; layer: 'them' | 'league' | 'both' })`. Marks, positioned in % of the map like `.rd`:
  - *Their habit*: filled `--read` diamond, 22 px, with its round count in `--bg` inside;
  - *Standard*: hollow diamond, 2 px `--t2` stroke;
  - *Too few rounds*: hollow diamond, 2 px dashed `--t3` stroke;
  - each mark is a `button` with `aria-pressed` and `aria-label` "{name}, {label text}, {rounds} rounds";
  - league layer: a `--t2` disc at each spot, opacity .18, diameter `max(8, 64 * sqrt(leagueShare))` px, `aria-hidden`; `'them'` hides discs, `'league'` hides diamonds, `'both'` shows both.
- Produces: `SpotRounds({ casts, animate }: { casts: SpotCast[]; animate: boolean })`: one dot per cast with a position (yellow for every cast of the selected spot, since all of them count), labelled "G{g} R{r}" through `stackLabels`, and a `Ring` around them (centre = mean, radius = max distance + 12 px, as `findingRing` in `src/after/model.ts`; reuse that function by passing `{ round, x, y, counted: true }` points). Casts without a position are skipped. Each dot has `role="img"` and an `aria-label` "Game {g} round {r}, {player}, {ability}, {time label}" (§9).

- [ ] **Step 1: Write the failing tests** in `tests/before-map.test.tsx` (render inside `MapCanvas` with a fixed size, like `tests/after-findingview.test.tsx`): `spot marks: shapes by label` (three spots, one per label → one `.mk.habit` with the count text, one `.mk.standard`, one `.mk.too_few`); `spot marks: league layer` (`layer="league"` → 0 buttons, 3 discs); `spot rounds: skips casts without a position` (3 casts, one `x: null` → 2 dots, no element at `left: 50%; top: 50%`); `spot rounds: identical points` (3 casts at one point → ring rendered, labels in one merged list "G1 R1 G1 R2 G1 R3"); `spot rounds: 32 rounds` (32 casts → 32 dots, every label text present once); `spot rounds: text alternatives` (a dot's `aria-label` reads "Game 1 round 3, Ash, Trapwire, Buy phase").
- [ ] **Step 2: Run** `npx vitest run tests/before-map.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the two components and `before.css` (tokens only; diamond = 45° rotated square with `transform`, no `clip-path`; selected mark gets the 2 px `--t1` focus-style outline; reduced motion: no transitions).
- [ ] **Step 4: Run** `npx vitest run` → PASS.
- [ ] **Step 5: Commit** `git add src/before tests/before-map.test.tsx && git commit -m "Before map layers: spot marks, league discs, rounds behind a spot"`.

### Task 4: Before the match page

**Files:**
- Rewrite: `src/pages/BeforeMatch.tsx`
- Create: `src/before/FiltersColumn.tsx`, `src/before/SpotList.tsx`, `e2e/before.spec.ts`
- Modify: `src/components/Layout.tsx` (top-bar map picker: maps where the opponent has 0 games are `disabled` and read "{map} (no games)"), `src/components/SpotDetail.tsx` (restyle to tokens; it moves to the board's `below` area), `e2e/walkthrough.spec.ts` (replace old Before assertions)
- Delete: `src/components/MapView.tsx`, `src/components/SpotMarker.tsx`, and `src/components/Legends.tsx` if nothing else imports them (`grep -rn` first; the Report page may still use `SpotMarker`, then keep it)

**Interfaces:**
- URL params (unchanged names): `opp`, `map`, `side`, `cat`, `use`, `player`, `agent`, `time`, `spot`, `view` (`them` default, `league`, `both`).
- `FiltersColumn({ facets, filters, side, onChange })` in the 176 px column, top to bottom: Side (Defence, Attack); Utility (Sentinel with an indented Setup / Used / Both row, Recon, Smokes, Mollies, Flashes; each with its round count); Player or agent (one `select` with two `optgroup`s, "Players" and "Agents", each option with its count; choosing one clears the other param); Time in round (four checkboxes with counts); **Reset filters**. Each group is one tab stop with arrow keys inside (roving `tabindex`, as `Ladder`). Counts use the §6 number roll (move the roll markup from `FindingView` into `src/board/Roll.tsx` and use it in both places).
- `SpotList({ spots, selectedId, onSelect })`: buttons with `aria-pressed`; each row: label mark (same shape as the map), spot name with its top ability under it, "{rounds} rounds" and "{share} vs {leagueShare} league" on the right, and two 5 px bars under the name spanning the row: the opponent's share (`--read` on *Their habit* rows, `--t2` on the others, because yellow means habit only) above the league's share (`--t3`), both on one scale from 0 to the largest share in the list; the bars are `aria-hidden` (the text carries the numbers). Sorted with `sortByImportance`. Scrolls on its own with the eased edge fade (§6 polish rules).
- Side panel, top to bottom: title "How {opponent} plays {map}"; meta line "{n} games · {rounds} {side} rounds · {first date} to {last date}"; the Them / League / Both toggle (`Segmented`); `SpotList`; link **Open printable brief** (`/report?opp=…&map=…`).
- Below: `SpotDetail` for the selected spot (the rounds table), then **Operator** (`OperatorPanel`) and **What's standard** side by side (one column under 700 px).
- Map: `MapCanvas` with `SpotMarks`, and `SpotRounds` for the selected spot; `hotCallout` = the selected spot's name. Caption under the map: "Spots are where the player stood when they used the ability."
- States: loading → the board's skeleton shapes (as After); fetch error → `ErrorBox`; no games on this map → "No earlier games for {opponent} on {map}."; filters leave nothing → "No spots match these filters." + **Reset filters**; `?state=empty` → the same empty sentence.
- Removed from the page: the charts card, the findings table and the games table (the side panel list and meta line replace them).

- [ ] **Step 1: Write the failing e2e tests** in `e2e/before.spec.ts` (demo data): `before: board` (`/before?opp=alpha&map=haven` → title "How {name} plays Haven"; map diamonds count equals the side-panel rows; the caption sentence is present); `before: bar colours` (a *Standard* row's opponent bar is not `--read`; a *Their habit* row's is); `before: select a spot` (click the first row → it is `aria-pressed="true"`, the map shows dots with "G" labels and one ring, `SpotDetail` lists the same number of rounds as the row says); `before: filters` (choose Setup → every count updates, Used option disabled when its count is 0; keyboard: focus the Utility group, ArrowDown moves the selection, one tab stop); `before: league toggle` (League → no diamonds, discs visible; Both → both); `before: map with no games` (a demo opponent's 0-game map by URL → the no-games sentence; the top-bar option for it is disabled); `before: filters leave nothing` (`?player=Nobody` → empty sentence, Reset filters brings the rows back); `before: no sideways scroll at 390 px`.
- [ ] **Step 2: Run** `npx playwright test e2e/before.spec.ts` → FAIL.
- [ ] **Step 3: Implement** the page and components on `Board` (Global Constraints, §6 polish rules: four alignment edges, the selected row 4 px proud with `.cut`, buttons on one line).
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b --noEmit && npm run build && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git add -A src e2e && git commit -m "Before the match on the Tactical board"`.

### Task 5: Checks on demo and real data

**Files:**
- Test: whole suite; no new files unless a check fails

- [ ] **Step 1: Impeccable:** against a `COLD_READ_DEMO=1` preview, `bash ~/.claude/skills/impeccable/scripts/impeccable detect --json "http://localhost:4173/before?opp=alpha&map=haven" --viewport 1440x900`, then `--viewport 390x844` → no findings (fix and re-run if any).
- [ ] **Step 2: Screenshots** of `/before` at 1440, 1024 and 390 on demo data, reviewed against §3's anti-goals (no card grid, map is the largest element, no thin small text).
- [ ] **Step 3: Real data (local only):** `npm run dev`, open `/before` for 100 Thieves on Haven and one other opponent and map: dots of a selected spot sit on the floor near its diamond; counts in the column, the rows and the map agree. Screenshots only into `~/stl-derived/mockups/`.
- [ ] **Step 4: Run** `npm test && npm run build && npx playwright test` → PASS.
- [ ] **Step 5: Commit** any fixes: `git commit -am "Before: fixes from checks"`.
