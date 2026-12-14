# Tactical Board, Plan 1: Foundation and After the match

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the *Dispatch*-derived look with the Tactical board visual system and ship a complete After-the-match page on it, working on both demo data and local real data.

**Architecture:** New design tokens and one font replace the old skin layer (`src/theme.css`). Per-map data (floor-snapped callouts, a floor mask, the minimap image) is generated once from valorant-api into the repository. Findings are computed in the browser by a rewritten `buildFindings`. The After page is rebuilt from small board components (map canvas, ring, ladder, finding list, round panel) that Plan 2 reuses for the Before page.

**Tech Stack:** React 19, Vite 8, TypeScript 7, react-router-dom 7, Vitest 5, Playwright 1.66, Python 3 (stdlib + zstandard; Pillow for the map script only).

**Spec:** `docs/superpowers/specs/2026-12-14-tactical-board-design.md` (approved 14 Dec 2026). Section numbers below (§) refer to it.

**Out of scope (later plans):** Before page and `SpotCast` changes (§7.2, §8.5) → Plan 2. Track record, Method, Report, Home, Demo guide restyle and print (§7.3–7.7) → Plan 3. Until Plan 3, those pages keep working with the new tokens but their old layouts.

## Global Constraints

- GRID data and anything derived from it never enter the repository, `public/`, `dist/`, a screenshot posted anywhere, or the `og:image`. Real data is read only from `~/stl-derived` via `/local/` (§4).
- Never push to `main`; work on branch `tactical-board`, commit locally.
- Animate only `transform`, `opacity` and SVG `stroke-dashoffset`; one easing `cubic-bezier(.23,1,.32,1)`; every animation has a `prefers-reduced-motion` path (§6 Motion).
- Tokens exactly as §6 Colour: `--bg #121110`, `--s1 #191816`, `--s2 #201f1c`, `--s3 #2a2825`, `--rule rgba(236,232,225,.09)`, `--t1 #ece8e1`, `--t2 #b9b4ab`, `--t3 #8f8a83`, `--ally #35c6b8`, `--enemy #f0525c`, `--read #f2c94c`. `--t3` text only on `--bg`/`--s1`.
- Yellow (`--read`) means readable and nothing else.
- Type: Archivo only (variable, self-hosted), width 75 for numbers/round numbers/map labels/page titles, 100 otherwise; weights ≥ 400; ≤ 12 px text weight ≥ 500; `font-variant-numeric: tabular-nums` globally. No monospace.
- Corner cut `clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)` only on the selected/active thing and primary buttons. No rounded cards.
- Polish rules of §6 (four alignment edges, one-line buttons, highlights 4 px proud, focus ring always, group fades, hue-tinted shadows, eased list-edge fade only, `svh` heights, no sideways scroll at any width).
- Copy is plain, no exclamation marks, no trailing periods on labels and buttons; buttons name the action.
- Cast positions are "where the player stood when they used it"; say so once per view.

## Review Focus

1. **A match with no findings** (common on demo match `demo-m5` and some real games): the page shows the §7.1 empty-state sentence and the rule, the map shows the first round, nothing crashes. → Task 7 test `after: empty state`.
2. **A player whose position is unknown** (`x: null`): not drawn, listed as "position unknown" in the round's event panel; no dot at the map centre. → Task 3 test (ingest emits null), Task 7 test `after: unknown position`.
3. **Overtime rounds** (`half: 3`): shown on the ladder after an "Overtime" break with each round's side; never counted in a finding. → Task 4 test `buildFindings ignores overtime`, Task 6 test `ladder: overtime`.
4. **More than six findings**: six shown, then "Show all (N)"; keys `1`–`6` map to the visible order. → Task 7 test `after: show all`.
5. **An agent portrait that fails to load** (offline, renamed agent): initials in the same ring. → Task 6 test `portrait: falls back to initials`.

---

### Task 1: Tokens, font and contrast test

**Files:**
- Create: `src/styles/tokens.css`, `tests/contrast.test.ts`
- Modify: `src/main.tsx` (drop Montserrat/Rajdhani imports and `theme.css`; import `@fontsource-variable/archivo/wdth.css` and `./styles/tokens.css`), `package.json` (remove `@fontsource/montserrat`, `@fontsource/rajdhani`; add `@fontsource-variable/archivo`), `src/styles.css` (replace every old font-family and hard-coded colour with tokens; delete rules that only served the Dispatch skin)
- Delete: `src/theme.css`

**Interfaces:**
- Produces: CSS custom properties of §6 plus `--cut` (the clip-path above), `--ease`, `--w-narrow: 75`, and utility classes `.num` (width 75, tabular), `.cut` (applies `--cut`). Global `::selection`, `caret-color`, `scrollbar-color`, `:focus-visible` (2 px `--t1`, offset 3 px).
- Produces: `TEXT_ON` map exported from `tests/contrast.test.ts` is not shared; the test parses `tokens.css` directly.

- [ ] **Step 1: Write the failing test** `tests/contrast.test.ts`: parse `src/styles/tokens.css`, compute WCAG contrast; assert `--t1`,`--t2` ≥ 4.5 on `--bg`,`--s1`,`--s2`,`--s3`; `--t3` ≥ 4.5 on `--bg`,`--s1`; `--bg` ≥ 4.5 on `--read`, `--ally`, `--enemy` (dark text on coloured fills).
- [ ] **Step 2: Run** `npx vitest run tests/contrast.test.ts` → FAIL (file not found).
- [ ] **Step 3: Write `tokens.css`** with the Global Constraints values; install the font (`npm i @fontsource-variable/archivo && npm rm @fontsource/montserrat @fontsource/rajdhani`); update `main.tsx`; delete `theme.css`; sweep `styles.css` (`grep -n "Rajdhani\|Montserrat\|#[0-9a-f]\{3,6\}" src/styles.css` must end with only token definitions).
- [ ] **Step 4: Run** `npx vitest run && npm run build` → PASS, build succeeds.
- [ ] **Step 5: Look:** `npm run preview`, screenshot `/after` and `/before` at 1440×900; pages render (old layout, new tokens, no Dispatch fonts).
- [ ] **Step 6: Commit** `git commit -am "Tokens and Archivo replace the Dispatch skin"`.

### Task 2: Per-map data from valorant-api

**Files:**
- Create: `scripts/map-floor.py`, `src/data/maps/{mapId}.json` (generated), `public/maps/{mapId}.png` (generated), `src/data/agents.json` (generated), `src/lib/maps-data.ts`, `tests/maps-data.test.ts`
- Modify: `README.md` (map section: valorant-api minimaps are used; `pip install pillow` and `python3 -I scripts/map-floor.py` to refresh)

**Interfaces:**
- Produces file format `src/data/maps/{mapId}.json`: `{ id, name, image: "maps/{mapId}.png", callouts: { name: string; region: string; x: number; y: number }[], floor: { n: 128, bits: string } }` where `bits` is base64 of a row-major bitset, 1 = floor (minimap alpha > 200). `mapId` = lower-case valorant-api `displayName`.
- Produces `src/data/agents.json`: `Record<agentDisplayName, { icon: string }>` (valorant-api `displayIcon` URLs, playable agents only).
- Produces `src/lib/maps-data.ts`: `getMapData(mapId: string): MapData | undefined`, `onFloor(m: MapData, x: number, y: number): boolean`, `mapImageUrl(m: MapData): string` (prefixes `import.meta.env.BASE_URL`), `agentIcon(agent: string): string | undefined`. Map JSONs are imported with `import.meta.glob('../data/maps/*.json', { eager: true })`.

- [ ] **Step 1: Write the failing test** `tests/maps-data.test.ts`: for every map file: callouts non-empty, every callout `onFloor`; Haven's `C Long` and `C Lobby` exist and are on floor; `floor.bits` decodes to 128×128; `agents.json` has `Killjoy`, `Cypher`, `Vyse`, `Veto`.
- [ ] **Step 2: Run** `npx vitest run tests/maps-data.test.ts` → FAIL.
- [ ] **Step 3: Write `scripts/map-floor.py`**: fetch `https://valorant-api.com/v1/maps` and `/v1/agents?isPlayableCharacter=true`; keep maps with `tacticalDescription` and callouts (competitive pool); download each `displayIcon`; transform callouts with `x = loc.y*xMultiplier + xScalarToAdd`, `y = loc.x*yMultiplier + yScalarToAdd`; snap a callout whose 13×13 px neighbourhood (radius 6 at 1024 px) is not all floor to the nearest point that is, searching outward ring by ring (the algorithm used on 14 Dec for Haven); downsample alpha to 128×128 (floor if > 50 % of the block's pixels are floor). Requests carry `User-Agent: cold-read-map-floor`.
- [ ] **Step 4: Run** `python3 -I scripts/map-floor.py` then `npx vitest run tests/maps-data.test.ts` → PASS. Print the list of snapped callouts per map in the script output; check Haven lists C Long and C Lobby.
- [ ] **Step 5: Implement `src/lib/maps-data.ts`** and run `npx vitest run` → PASS.
- [ ] **Step 6: Commit** generated files and code: `git add scripts/map-floor.py src/data public/maps src/lib/maps-data.ts tests/maps-data.test.ts README.md && git commit -m "Per-map callouts, floor masks and minimaps from valorant-api"`.

### Task 3: Ingest: setup-only spots, null positions, one callout source

**Files:**
- Modify: `scripts/ingest.py`
- Create: `scripts/test_ingest.py` (stdlib `unittest`)

**Interfaces:**
- Consumes: `src/data/maps/{mapId}.json` callouts (Task 2) in place of valorant-api callouts inside `load_vapi`/`callout()`; the transform still comes from valorant-api.
- Produces (match files): `positions[].x/y` may be `null`; kill `x,y,kx,ky` may be `null`; each sentinel cast has `use`.

- [ ] **Step 1: Write the failing tests** in `scripts/test_ingest.py`: `use_of('Neural Theft') == 'used'`, `use_of('neural-theft') == 'used'`, `use_of('Trapwire') == 'setup'`; every id in the 27-ability list maps to `'sentinel'` in `CAT`; `pick_cast(casts)` (new pure helper) returns the earliest sentinel cast with `use == 'setup'` and returns `None` when only `used` casts exist; `position_or_none(None) is None` (new helper replacing the `x = y = 0.5` fallbacks).
- [ ] **Step 2: Run** `python3 -I -m unittest scripts/test_ingest.py` → FAIL (helpers missing). The module must be importable without running the ingest: wrap the pipeline in `def main()` + `if __name__ == '__main__': main()` if it is not already.
- [ ] **Step 3: Implement** `pick_cast` and use it at the timeline step (§8.2: sentinel setup, else standing position; no other utility); replace both `0.5` fallbacks with `None` and skip the snapshot-position check that compared against 0.5; read callouts from the repo map files.
- [ ] **Step 4: Run** `python3 -I -m unittest scripts/test_ingest.py` → PASS.
- [ ] **Step 5: Re-run the ingest** in the background (`python3 -I -u scripts/ingest.py`, ~17 min) and check `m-2843066-g1.json` (C9 vs 100 Thieves, Haven): Xeppaa's C Lobby rounds are still `[3,4,5,7,8,9,10,11]`, no position equals `0.5,0.5`, sentinel casts carry `use`.
- [ ] **Step 6: Commit** `git commit -am "ingest: setup-only spots, null for unknown positions, repo callouts"`.

### Task 4: Types and `buildFindings`

**Files:**
- Modify: `src/types.ts`, `src/lib/summary.ts`, `tests/lib.test.ts`, every importer of `ReadFinding` (`grep -rn "ReadFinding\|buildFindings" src`)

**Interfaces:**
- Produces in `src/types.ts`: `type Use = 'setup' | 'used'`; `RoundCast.use?: Use`; `RoundPosition.x: number | null`, `.y: number | null`; `RoundKill.x/y/kx/ky: number | null` (kx/ky stay optional).
- Produces in `src/lib/summary.ts`: `interface Finding` exactly as §8.8; `buildFindings(match: MatchFile): Finding[]` (threshold: a spot in ≥ 3 rounds of half 1 or 2; overtime ignored; `kind` from the timeline cell's `spotType` (`utility` → `'setup'`); `points` = one per round of the half with a known position: the counted round's matching sentinel setup cast nearest the spot centre for setups, else the player's snapshot position; sorted setups first, then by `rounds.length` desc); `findingSentence(f: Finding, playerName: string): string` ("Xeppaa set up at C Lobby" / "Xeppaa held C Lobby"); `abilityMix(f): string` ("6 Alarmbot, 2 Turret").

- [ ] **Step 1: Write the failing tests** in `tests/lib.test.ts` (replace the old `buildFindings` tests): on every demo match, for every finding: `f.rounds.length >= 3`, `f.points.filter(p => p.counted).map(p => p.round)` equals `f.rounds`, `f.of` equals the number of rounds in that half, no round > 24; `buildFindings ignores overtime` (fixture: a match with rounds 25–28 using one spot 4 times → no finding for half 3); `findingSentence` and `abilityMix` produce the strings above for a fixture.
- [ ] **Step 2: Run** `npx vitest run tests/lib.test.ts` → FAIL.
- [ ] **Step 3: Implement** the types and functions; fix compile errors in importers so `tsc --noEmit` passes (the old After page may lose its text until Task 7; keep it compiling).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** `git commit -am "Findings: 3+ rounds per regulation half, with per-round points"`.

### Task 5: Plausible demo data

**Files:**
- Modify: `scripts/generate-mock.mjs`, regenerated `public/data/**`
- Create: `tests/demo-plausibility.test.ts`

**Interfaces:**
- Consumes: `src/data/maps/*.json` (read with `fs`, decode floor bits the same way as `maps-data.ts`; put the decoder in `scripts/floor.mjs` and import it from both the generator and `src/lib/maps-data.ts` if the bundler allows, else duplicate the 10-line decoder and test both against the same fixture).
- Produces: demo matches whose positions and casts lie on floor, jittered (σ ≈ 0.012) around callouts whose `region` suits the side (attackers: their side's spawn/lobby regions early, sites later; defenders: site regions), with sentinel casts carrying `use`; Haven, Bind and Ascent keep their ids.

- [ ] **Step 1: Write the failing test** `tests/demo-plausibility.test.ts`: every non-null position, cast and kill coordinate in every demo match is `onFloor`; every demo match except `demo-m5` has ≥ 1 finding and `demo-m5` has 0 (the empty-state match); at least one demo finding has a ring spread > 0.015 (no stacked identical points).
- [ ] **Step 2: Run** `npx vitest run tests/demo-plausibility.test.ts` → FAIL.
- [ ] **Step 3: Rewrite the position/cast placement** in `generate-mock.mjs` (the blocks around `posOf`, `spotXY`, `casts.push`) to sample from the map data; set `use`; keep seeds so output is deterministic. Run `npm run mock`.
- [ ] **Step 4: Run** `npx vitest run` → PASS.
- [ ] **Step 5: Commit** `git add scripts public/data tests && git commit -m "Demo data: on-floor, side-appropriate positions"`.

### Task 6: Board components

**Files:**
- Create: `src/board/Board.tsx` (layout grid), `src/board/MapCanvas.tsx`, `src/board/Ring.tsx`, `src/board/Ladder.tsx`, `src/board/Portrait.tsx`, `src/board/relax.ts`, `src/board/board.css`, `tests/relax.test.ts`, `e2e/board.spec.ts`
- Modify: `src/components/Layout.tsx` (top bar per §7: 52 px, links Home · Before the match · After the match · Track record · Method; Report and Demo guide move to the footer; footer line "Cold Read is not endorsed by Riot Games."), `index.html`

**Interfaces:**
- `Board({ map, column, side }: { map: ReactNode; column: ReactNode; side: ReactNode })`: the three-column grid of §7 with the §9 breakpoints (≥ 1200 three columns; 700–1199 side on top; < 700 one column).
- `MapCanvas({ mapId, children, hotCallout, showAllCallouts }: {...})`: square, `max-height: calc(100svh - 140px)`; draws the local minimap image and tape labels (sites always; others always on ≥ 700 px, only `hotCallout` when narrower unless `showAllCallouts`); exposes a `useMapSize()` hook (px width via `ResizeObserver`) to children.
- `Ring({ cx, cy, r, animate }: { cx: number; cy: number; r: number /* map-width fraction */; animate: boolean })`: pixel SVG circle, draws via `stroke-dashoffset` 520 ms when `animate`, drawn instantly under reduced motion.
- `Ladder({ rounds, selected, onSelect, marks }: { rounds: { n: number; won: boolean; side: Side; half: 1|2|3 }[]; selected: number; onSelect(n: number, via: 'pointer'|'key'): void; marks: Record<number, 'on'|'dim'> })`: listbox with roving tabindex, ↑/↓/Home/End, "Sides swap" and "Overtime" breaks, OT rounds show A/D; under 700 px a wrapped grid (12 per row), never horizontal scroll.
- `Portrait({ agent, name, team, size })`: valorant-api icon in a team ring; on `error` shows initials.
- `relaxLabels(points: { id: string; x: number; y: number }[], sizePx: number, minPx = 22, maxShiftPx = 11): Record<string, { dx: number; dy: number }>`: moves labels only, never more than `maxShiftPx`.

- [ ] **Step 1: Write the failing tests:** `tests/relax.test.ts`: three identical points get labels ≥ 20 px apart and no shift > 11 px; separated points get zero shift. `e2e/board.spec.ts` (on demo data): `ladder: overtime` (a demo match with OT shows an "Overtime" break and A/D on OT rounds), `ladder: keyboard` (focus ladder, ArrowDown twice → round 3 selected, one tab stop), `portrait: falls back to initials` (route the icon URL to 404 → initials visible), `no sideways scroll` at 390×844 on `/after` (`document.documentElement.scrollWidth <= 390`).
- [ ] **Step 2: Run** `npx vitest run tests/relax.test.ts` and `npx playwright test e2e/board.spec.ts` → FAIL.
- [ ] **Step 3: Implement** the components and `board.css` (Global Constraints; polish rules; ladder selected row 4 px proud with `.cut`). Add one demo match with overtime to the generator if none exists (Task 5 seed change) and regenerate.
- [ ] **Step 4: Run** both test commands → PASS.
- [ ] **Step 5: Commit** `git add src/board src/components/Layout.tsx index.html tests e2e scripts public/data && git commit -m "Board components: map canvas, ring, ladder, portrait"`.

### Task 7: After the match page

**Files:**
- Rewrite: `src/pages/AfterMatch.tsx`
- Create: `src/after/FindingList.tsx`, `src/after/FindingView.tsx`, `src/after/RoundView.tsx`, `src/after/RoundPanel.tsx`, `src/after/useReplay.ts`, `src/after/useShortcuts.ts`, `src/after/after.css`, `e2e/after.spec.ts`
- Modify: `src/components/Help.tsx` (keyboard shortcut list + "Keyboard shortcuts" on/off switch stored in `localStorage['coldread-shortcuts']`), `e2e/walkthrough.spec.ts` (remove the old After assertions)
- Delete: `src/components/Timeline.tsx`, `src/components/Minimap.tsx` and their CSS if nothing else imports them

**Interfaces:**
- URL params: `match`, `finding` (index into the sorted list), `round`. Selecting a finding sets `finding` and `round` (first counted round); selecting a round keeps `finding`.
- `useReplay(events: ReplayEvent[], stepMs = 600): { playing: boolean; current: number; start(): void; stop(): void }`, cancelled on unmount and on round change.
- `ReplayEvent = { t: number; kind: 'setup' | 'kill' | 'plant'; actor?: string; victim?: string; x: number | null; y: number | null; kx?: number | null; ky?: number | null; text: string }`, built from a round: home and away sentinel setup casts, kills, the spike plant (`"{name} planted on {site} ({outcome})"`), sorted by `t`, `t < 0` shown as "buy".
- `useShortcuts(handlers, enabled)`: active only when focus is inside `main` and not in `input`, `textarea`, `[contenteditable]`.

- [ ] **Step 1: Write the failing e2e tests** in `e2e/after.spec.ts` (demo data): `after: finding reveal` (open `/after?match=demo-m1`; side panel shows the title "Where we got readable", the rule line verbatim "Same setup or standing spot in 3 or more rounds of one half", first finding pressed; yellow dot count on the map equals the finding's "N of M" N and the ladder's full-strength marks); `after: round view and replay` (click a ladder round → ten or fewer portraits, none at map centre; press R → button reads "Stop replay", event rows highlight in order; press R → "Replay round"); `after: copy link` (click "Copy link to this finding" → button shows "Copied"; clipboard text contains `finding=`); `after: empty state` (`/after?match=demo-m5` shows "No setup or standing spot was repeated in 3 or more rounds of a half in this match."); `after: unknown position` (fixture match with one `x: null` → "position unknown" in the panel and no portrait for that player); `after: show all` (fixture with 8 findings → 6 rows and "Show all (8)"); `after: shortcuts off` (turn off in Help → key `2` does nothing); `after: reduced motion` (emulate `reducedMotion: 'reduce'` → the ring is fully drawn immediately and dots are visible without waiting).
- [ ] **Step 2: Run** `npx playwright test e2e/after.spec.ts` → FAIL.
- [ ] **Step 3: Implement the page** per §7.1 and the §6 Micro-interactions table (number roll, text+icon swap, copy check, skeleton then reveal, picker menu grows from its button, "How is this counted?" → `/methodology`). Finding view timings: ring 520 ms, dots land in round order 300 ms each 120 ms apart, count rolls as yellow dots land; ring = mean of counted points, radius = max distance + 12 px; grey points may sit inside it. Round view: snapshot label "Last known position by about 20 s"; replay moves killer and victim portraits to `kx,ky` / `x,y` (skip when null). Live region: polite while browsing, silent during replay, one summary when replay ends ("Replay finished: N events"). Preload all portraits of the match before the first reveal.
- [ ] **Step 4: Run** `npx playwright test && npx vitest run && npm run build` → all PASS.
- [ ] **Step 5: Real data check:** `npm run dev`, open `/after?match=m-2843066-g1` (local only): three Xeppaa findings (C Lobby 8 of 12, B Site 8 of 10, A Garden 3 of 12) render; screenshot only into `~/stl-derived/mockups/` (never into the repo).
- [ ] **Step 6: Commit** `git add -A src e2e && git commit -m "After the match on the Tactical board"`.

### Task 8: Meta tags, preview image, final checks

**Files:**
- Modify: `index.html` (title "Cold Read", description, `og:title`, `og:description`, `og:image` = `og.png`, `twitter:card` = `summary_large_image`, `theme-color` = `#121110`)
- Create: `scripts/og-image.mjs` (Playwright, demo data only: `COLD_READ_DEMO=1` preview, open `/after?match=demo-m1`, wait for the reveal, screenshot 1200×630 to `public/og.png`), `e2e/perf.spec.ts`
- Test: whole suite

**Interfaces:**
- `e2e/perf.spec.ts`: skipped unless `PERF=1`; records a Chrome trace (via `page.context().newCDPSession` + `Tracing.start`) around a finding reveal and a 10-event replay; asserts average fps ≥ 58 and max frame ≤ 33 ms. Run with real data on the Dell: `PERF=1 npx playwright test e2e/perf.spec.ts` against `npm run preview` without `COLD_READ_DEMO`.

- [ ] **Step 1: Write** `e2e/perf.spec.ts` and run it with `PERF=1` on demo data → record the numbers.
- [ ] **Step 2: Fix** any frame over 33 ms (first suspects: portrait decode → preload; label relaxation → memoise per map size) until it passes; then run it once on local real data and record the result in the commit message.
- [ ] **Step 3: Generate** `public/og.png` with `node scripts/og-image.mjs`; open it and confirm it shows demo names only.
- [ ] **Step 4: Run** `npm test && npm run build && npx playwright test`, then `/home/adi/.claude/skills/impeccable/scripts/impeccable detect --json http://localhost:4173/after --viewport 1440x900` and `--viewport 390x844` against the demo preview → no findings (fix and re-run if any).
- [ ] **Step 5: Real-data check (local only):** write `scripts/check-real.mjs` (reads `~/stl-derived/data/matches/*.json`, never copies them): for every Cloud9 game, run `buildFindings` (import via `vite-node` or a small esbuild bundle) and assert counted points equal `rounds`; report every non-null position, cast and kill that is off the floor (`onFloor`), grouped by map. Run it; all 8 Haven games and at least one game per other map must report zero count mismatches; record the off-floor report in the commit message.
- [ ] **Step 6: Screenshots** of `/after` at 1440, 1024 and 390 (demo data) reviewed against §3 anti-goals; fix what fails.
- [ ] **Step 7: Commit** `git add -A scripts public index.html e2e && git commit -m "Meta tags, preview image, perf and real-data checks"`.
