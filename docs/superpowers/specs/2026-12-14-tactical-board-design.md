# Cold Read: "Tactical board" redesign

| | |
|---|---|
| Status | Draft v3 for approval, 14 Dec 2026. Revised after an EGM review (reports in [`egm-review/`](egm-review/)). Implemented so far: §8.1 only. |
| Author | Aditya, with Claude |
| Approvers | Aditya; Roshan (owner of this repository's front end) |
| Repository | [`Roshan279/cold-read`](https://github.com/Roshan279/cold-read), local branch `tactical-board` (based on `after-polish`, not pushed). Pull request into `main` only after Roshan agrees. |

## 1. Context and why

Cold Read is our team's entry to the **Sky's The Limit 2026 Cloud9 × JetBrains hackathon**, Category 1 (a VALORANT scouting tool for pro coaches). The judges are the organisers' panel. They score five equal criteria, one of which is design, and last year's winners were picked for "design and usability for Cloud9 staff". Most judges see only a ~3-minute submission video. About 35 rival entries in the category are public, many of them dark dashboards with heatmaps. The data is GRID's event data for professional matches, supplied by the organisers under a licence (§4). "Our team" in the product means the team being reviewed; in development that is Cloud9.

The current front end borrows its look from the game *Dispatch*. Judges who know that game may read the interface as borrowed. A second dark redesign (branch `redesign`, which exists only on Aditya's Windows laptop, "the LOQ", and was never pushed) did not satisfy the team either.

An Impeccable critique (Impeccable is a design-review skill: one reviewer scores the 10 Nielsen usability heuristics out of 40, and a script scans for template patterns) scored a third attempt 23/40. Its verdict was "VALORANT data inside a stock dark-dashboard shell".

This redesign aims for three things: a coach recognises VALORANT's language at once, the screen could not be mistaken for another product, and the video contains one frame no rival has. Section 11 says how each is checked.

## 2. What the product does

The pages and their questions stay the same. Section 8 changes some counts and categories behind them, and says which.

- **After the match** (the headline): where our own team became **readable** (an opponent could predict it). Readable means the same sentinel setup spot, or the same standing spot, in 3 or more rounds of one half.
- **Before the match**: an opponent's utility and standing spots on a map, each labelled *Their habit*, *Standard* (the league does the same) or *Too few rounds*, with the rounds behind every label. The label thresholds are produced by the ingest and explained on the Method page.
- **Track record**: for past matches, the share of rounds we expected an opponent to use a spot against the share they actually used it, and whether each prediction was a hit.
- **Method**: how labels are made, tested numbers with intervals, dropped ideas, limitations.
- **Scouting report**: a printable brief, one A4 page per map.

## 3. Goals, non-goals, anti-goals

### Goals

1. A visual identity of our own that uses VALORANT's language (its maps, agents, callouts, team colours) without copying Riot's client or *Dispatch*.
2. On the After and Before pages, the map is the largest element.
3. The **finding reveal**: a player's setups for a half land round by round on the map, most of them inside one yellow circle ("8 of 12").
4. Real GRID data drives development and review. What the submission video shows is decided in §4.
5. Every sentinel ability counts: the 27 that appear in the data, plus Evolution (Veto's ultimate).
6. Every competitive map in valorant-api is listed; maps with no games in scope are shown but disabled.
7. The finding reveal and the round replay average at least 58 fps, with no frame over 33 ms, on the Dell laptop (Intel UHD 620). The site is fully usable by keyboard and respects reduced motion.

### Non-goals

- No new analysis claims or headline. The "did it cost you" column stays hidden until the pre-registered cost test passes (`cold-read-workspace/experiments/readable_cost.py`, with pass/fail bars written before its first run).
- No in-match use: Game Changers 2026 rules keep coaches on their own team's view and ban devices and notes in the match area.
- No backend; the site stays static.
- No data sources beyond the hackathon GRID data and valorant-api.
- Method, Track record, the print report and the Demo guide get the new tokens, type and components, not the board layout.

### Anti-goals (a failure even if it works)

- A generic dark dashboard: rounded cards everywhere, a big-number header, small labels above headings, monospace used as decoration, the same entrance animation on every section.
- A look that resembles Riot's client or *Dispatch*.
- Any position a VALORANT player would call impossible: a defending Cypher at the attackers' end of C Long in the buy phase, or a player drawn at the map centre because their position was missing.
- A count in the text that differs from the marks on screen.
- GRID data, or anything derived from it, anywhere §4 does not allow.

## 4. Constraints

- **Stack:** React + Vite + TypeScript, `react-router-dom`, Vitest, Playwright, built in JetBrains IDEs (the hackathon judges JetBrains use).
- **GRID data licence** (`stl-hackathon-2026-grid-starter/LICENSE.md`):
  - We may analyse and build on the data only to build, demonstrate, submit and have a Project judged, during the hackathon period (§2).
  - We may show the Project's outputs to judges and organisers, and in hackathon demos and events (§4b).
  - We may not publish, upload or make the data or any derivative available to third parties, including any public repository or website (§3a). The data may not be used after the hackathon period (§3c).
  - AI tools may process the data only with any "don't train on my inputs" option enabled (§4c).

  Therefore:
  - `scripts/ingest.py` writes only to `~/stl-derived`, outside every repository. The dev and preview servers serve it at `/local/`.
  - The public build and repository contain fabricated demo data only.
  - Real-data mockups live in `~/stl-derived/mockups/`.
  - **The submission video:** real-data screens are allowed in material shown to judges (§4b). Whether the video may carry them depends on where the Official Rules require it to be hosted (§12, decision 1).
- **Riot assets:** minimaps and agent portraits from valorant-api are used under Riot's fan-content policy, with the footer line "Cold Read is not endorsed by Riot Games."
- **Cast-from, not landed:** ability positions are where the player stood when they used the ability, not where it landed (GRID records no landing point). Every view that shows them says so once.
- **Repositories:** never push to `main` of `Roshan279/cold-read`, or anything to the team's empty submission repository `nish-nthm/coldread`. Feature branch and pull request only.
- **Performance:** animate only `transform`, `opacity` and SVG `stroke-dashoffset`.

## 5. Approaches considered

| ID | Approach | Trade-off | Outcome |
|---|---|---|---|
| A | **Match HUD**: VALORANT's slate and red, condensed caps everywhere, notched buttons | Reads as a fan skin of Riot's client: the borrowed-look problem again, and indistinguishable from rivals that skin the game. Most decoration work. | Rejected |
| B | **Analyst desk**: neutral work tool, game colours only inside the data | Original and calm, but no map-first layout, so no distinctive video frame; it looks like any dashboard. | Rejected |
| C | **Game language, own chrome**: VALORANT's data language inside a quiet frame of our own | Right balance, but as built it was a card grid around a small side map: template-like (critique 23/40). | Superseded by C2 |
| C2 | **Tactical board**: the real minimap is the largest element; rounds run down a ladder beside it; findings are the answer | Gives the video its frame, removes the 120-cell player × round grid (120 tab stops), and puts the one authored element, the real minimap, at the centre. Needs careful map data (callouts, floor). | **Chosen** |

A quick 3-advisor Decision Council run (a structured multi-perspective review, record in Aditya's `~/.claude/agent-memory/chairman/track-record.md`) preferred C over A and B. The C2 refinement followed the critique and three rounds of mockups. The mockups are illustration only; this document is the requirement. Fake-data mockups are at `.superpowers/brainstorm/*/content/` (git-ignored); the real-data one is outside the repository.

Architecture choices in §8 list their alternatives inline.

## 6. Visual system

Character: exact, quiet, sharp. World: the review room after a match, with the minimap, the round ladder and a coach's marker.

### Colour

Dark theme, chosen from the use scene (a coach reviewing footage at night beside the game).

| Token | Value | Use |
|---|---|---|
| `--bg` | `#121110` | page |
| `--s1` `--s2` `--s3` | `#191816` `#201f1c` `#2a2825` | surface steps: rows, hover, raised |
| `--rule` | `rgba(236,232,225,.09)` | hairlines |

All neutrals (surfaces and text) share one warm hue, about 40°, the same as `--t1`. The earlier draft mixed bluish surfaces with warm text.
| `--t1` `--t2` `--t3` | `#ece8e1` `#b9b4ab` `#8f8a83` | text: primary, secondary, muted |
| `--ally` / `--enemy` | `#35c6b8` / `#f0525c` | our team and rounds won / opponent and rounds lost |
| `--read` | `#f2c94c` | one meaning only: readable (our repeats on After, their habits on Before) |

- `--t3` is used for text only on `--bg` and `--s1`.
- A Vitest check computes the contrast of every text token on every surface it is used on and fails below 4.5:1 (3:1 for text 24 px and larger).
- No gradients, glows, glass or coloured shadows.

### Type

- One family: Archivo (variable, self-hosted).
- Width 75 for numbers, round numbers, map labels and page titles; width 100 for everything else.
- Weights 400–700, tabular figures everywhere.
- Rajdhani and Montserrat, the *Dispatch* fonts, are removed. No monospace.

### Corner cut

- A 10 px cut on the top-right corner (`clip-path`) marks the selected or active thing: the selected round, the active finding, primary buttons.
- Nothing else is cut.
- Only agent portraits and dots are round.
- No card grid: separation comes from space, surface steps and hairlines.

### Map labels

- Callouts are printed on the map like planning-board tape: width-75 capitals, 11 px, dark backing, just above their point so dots never cover them.
- Site letters are larger.

### Icons

Agent portraits from valorant-api in a ring of their team's colour. No icon font, no generic icon set, no emoji.

### Motion

- **Finding reveal:**
  1. The ring draws itself (`stroke-dashoffset`, 520 ms).
  2. Each round of the half lands in order: fade plus a 10 px drop, 300 ms, 120 ms apart.
  3. The count ticks up as each yellow dot lands.
- **Replay** steps through the round's events every 600 ms.
  - The actor's portrait scales to 1.25.
  - For a kill, the killer's and victim's portraits move to the positions recorded with that kill. An X appears at the victim, with a dashed line from the killer.
  - The event list follows the replay.
- Colour and background changes take 120–150 ms. Presses scale to 0.97.
- No entrance stagger, no hover lift, no looping motion.
- Arrow keys and shortcuts change state instantly. The finding reveal and the replay still animate, because their motion shows the order of rounds and events.
- Reduced motion: fades only, nothing moves, and the ring appears already drawn.
- One easing curve for everything that moves: `cubic-bezier(.23,1,.32,1)`.

### Polish rules

- **Few alignment edges:** everything snaps to four vertical edges: page margin, map, ladder, side panel. No one-off indents.
- **Buttons on one line:** button labels never wrap.
- **Highlights stick out:** the selected ladder row and the active finding extend 4 px past their column edge.
- **Focus ring always visible:** never removed. It follows the corner cut on cut elements.
- **No thin small text:** nothing lighter than 400; text of 12 px or smaller uses 500 or heavier.
- **Overlaps fade as a group:** dimmed marks (other findings' marks, dead players, grey rounds) use solid blended colours or a single layer's opacity, so overlapping dots never show a darker overlap.
- **Shadows take the hue they sit on:** a shadow under a yellow dot is dark amber; shadows on the map share the neutral hue.
- **Eased gradients only:** the one gradient is the fade at the edge of a scrolling list, drawn with an eased (multi-stop) curve rather than a linear one.
- **Meta tags and preview image:** title, description, `og:image` and `theme-color` on every route. The preview image is the finding reveal **rendered from demo data**, because link previews are public.

### Micro-interactions

Each one confirms an action or shows a state change. All use transform and opacity, and all respect reduced motion.

| Interaction | Where | Motion |
|---|---|---|
| Number roll | The finding count during the reveal; Before filter counts when a filter changes | Digits roll to the new value, 200 ms |
| Text and icon swap | Replay button ("Replay round" with a play glyph ↔ "Stop replay" with a stop glyph); copy button | Old fades out and up, new fades in from below, 160 ms |
| Copy link with success check | **Copy link to this finding** (new small feature: the URL already holds the selection) | Label swaps to "Copied" and a check draws in (`stroke-dashoffset`, 220 ms); back after 1.6 s |
| Skeleton, then reveal | While a match or scouting file loads: still shapes for the map frame, ladder rows and finding rows | Content fades in over the shapes, 200 ms; no shimmer |
| Menu grows from its button | Match, opponent and map pickers | Scale from 0.96 and fade, origin at the button, 160 ms in, 120 ms out |
| Checkbox tick | Time-in-round filters | Tick draws in, 150 ms |
| Page change | Every link to another page (top bar, footer, in-page links, Home buttons) | Along the tabs the page slides the way you moved: old page leaves 24 px towards the far side (120 ms), new page enters 32 px from the near side (300 ms, from 60 ms); the tab underline glides to the new tab (300 ms, same curve). Pages outside the tabs (report, use cases) fade out and rise in 12 px. The new page appears once loaded (max 1.5 s wait) and starts at its top; the rest of the topbar holds still. Back/Forward: the new page enters from the same side. Reduced motion: fades only, underline jumps |
| "How is this counted?" | Next to the rule line, linking to Method | Underline draws in, arrow moves 2 px, 150 ms |

Not used, and why: 3D tilt, card-stack and avatar-group hovers (decoration, and nothing here is a card or a group), gooey reveal (no "add" action), error shake and input-clear dissolve (nothing to submit), text reveal and shimmer (they delay reading or loop), toasts (the copy confirms on its own button).

## 7. Pages

The After and Before pages share one layout at 1200 px and wider:
- a 52 px top bar: the product name, page links, the match or opponent picker, and a note on the data source;
- the **map**: fluid, square, as tall as the viewport allows (sized with `svh`, so mobile browser bars never cut it);
- a 176 px column: the ladder on After, the filters on Before;
- a 420 px side panel.

### 7.1 After the match

**Side panel** (top to bottom):
- Title "Where we got readable".
- A meta line: map, date, result, opponent, the side we started on.
- The rule line, verbatim: "Same setup or standing spot in 3 or more rounds of one half".
- **Findings.**
  - Setup findings come first, then standing-spot findings. Within each kind, findings are sorted by rounds. At most 6 are shown, then "Show all".
  - Each finding shows the agent portrait, then "Xeppaa set up at **C Lobby**" (or "held **C Lobby**"), the agent, the half and its side, the ability mix ("6 Alarmbot, 2 Turret"), and "8 of 12".
- The **selected round**: its event list, which scrolls on its own, and **Replay round**.

**Ladder:**
- Every round, with its number and a W/L letter.
- A "sides swap" break after round 12, then an "overtime" break.
- Overtime rounds show their side, because sides swap every overtime round.
- Each finding's yellow marks: the selected finding's at full strength, the others at 28 %.

**Map, finding view:** where the player was in every round of that half, as numbered dots.
- Rounds counted in the finding are yellow dots; other rounds are grey dots.
- The ring's centre is the mean of the yellow dots. Its radius is the largest distance from that centre to a yellow dot, plus 12 px.
- Grey dots may fall inside the ring; they stay grey, so the ring means "the counted rounds are in here", not "only counted rounds are in here".
- Dots sit at their true positions. When dots overlap, only their number labels move apart (at most 11 px, with a short leader tick), and labels stay inside the ring for yellow dots.
- A portrait and count label sits beside the ring, on whichever side has room.

**Map, round view:**
- All ten players at their **last known position by about 20 seconds into the round** (the snapshot the ingest records). A player with no recorded position is not drawn; the selected-round list in the side panel says "position unknown".
- Setups are drawn as diamonds, kills as an X.
- The finding's ring stays visible if this round counts in the finding.

**Empty state:** "No setup or standing spot was repeated in 3 or more rounds of a half in this match." followed by the rule.

**Keyboard** (§9 covers how it is reached):
- `1`–`6` pick a finding.
- `↑`/`↓` change round. The ladder is a single tab stop.
- `R` starts or stops the replay.
- `Esc` returns to the finding.
- `C` shows every callout.

### 7.2 Before the match

The question: "What will this opponent do on this map, and how sure are we?"

**Picker** (top bar): opponent and map. Maps the opponent never played are listed but disabled ("no games").

**Filters column:**
- Side: Defence, Attack.
- Utility: Sentinel (the default), with Setup and Used sub-filters; Recon; Smokes; Mollies; Flashes.
- Player or agent.
- Time in round: buy phase, 0–20 s, 20–40 s, 40 s+.
- Every option shows how many rounds remain if it is chosen. Options that would leave nothing are disabled.

**Map:** the opponent's spots.
- *Their habit*: filled yellow diamond with its round count.
- *Standard*: hollow neutral diamond.
- *Too few rounds*: dashed hollow diamond.
- A **Them / League / Both** toggle overlays the league's share at the same spots as faint discs.

**Side panel:**
- Title "How {opponent} plays {map}".
- A meta line: games, rounds, dates.
- The spots as a ranked list. Each row shows its label, rounds, and share against the league, as text and as two short bars (theirs, yellow only on *Their habit* rows; the league's, muted). Chosen 15 Dec from three layout mockups.
- Selecting a spot shows the **rounds behind it** on the map, the same way as the After finding view: numbered dots labelled by game and round, and a ring around them. This needs §8.5.

**Below the side panel:**
- **Operator:** which opponent players buy the Operator sniper rifle, and in what share of their rounds.
- **What's standard:** the spots where this opponent plays exactly like the league, so a coach can skip preparing for them.

### 7.3 Track record

- A table with one row per past match: opponent, map, date, predictions, hits, misses. Expanding a row shows each prediction with predicted share against actual share as two short bars, and "hit" or "miss" as a word.
- A square scatter of predicted share against actual share for every prediction.
  - Both axes use the same fixed domain, 0 to the largest share plus a margin.
  - A 45° line marks a perfect prediction.
  - A Playwright test checks that every point is inside the plot frame.

### 7.4 Method

An "On this page" list (sticky, marks the section being read, jumps without a history entry and moves focus to the heading) beside a reading column; paragraphs stay within 68 characters. Sections are spaced evenly: 64 px either side of a hairline. Each tested or dropped finding puts its words on the left and its number with the interval bar on the right (280 px), so the figures line up down the page; the data facts sit in two columns. Under 1100 px the list hides and the page is one column; under 700 px findings and facts stack. (16 Dec: replaced the single centred column, which read like a PDF.)

### 7.5 Scouting report (print)

- A paper stylesheet: black on white, the minimap in greyscale, one A4 page per map, the round count on every spot.
- Habit spots get a black outline and a dark hatched fill, so they survive greyscale printing (the yellow alone prints as pale grey).
- Checked by printing one page to PDF in greyscale.

### 7.6 Home

One screen:
- The line "Cold Read shows where a team gets readable, round by round, with the rounds behind every claim".
- "Review our last match" (goes to After).
- "Scout an opponent" (goes to Before).
- A still of the top finding of the last match, drawn from demo data in the public build.

### 7.7 Demo guide

A QA page listing every state, every filter combination, and the loading, error and empty states. It gets the new tokens and is linked only from the footer.

## 8. Data changes

Files that change: `scripts/ingest.py`, `scripts/generate-mock.mjs`, `src/types.ts`, `src/lib/summary.ts`, `docs/DATA_CONTRACT.md`, `README.md` (its map section is out of date; add `pip install pillow` for `map-floor.py`), plus a new `scripts/map-floor.py` and `src/data/maps/`.

### 8.1 Every sentinel ability, tagged

Every ability of Cypher, Killjoy, Sage, Chamber, Deadlock, Vyse and Veto belongs to Sentinel. Each sentinel cast carries `use: 'setup' | 'used'`.

- **Used** (fired in the moment): Neural Theft, Healing Orb, Resurrection, Headhunter, Tour De Force, Annihilation, Steel Garden, Evolution.
- **Setup**: every other sentinel ability.

The ingest's `SENTINEL_USED` list is the only source of this split, and the front end never keeps a copy. A Python test asserts that all 27 ability ids seen in the data map to Sentinel and get the expected tag.

A one-off check of the category map found no sentinel ability outside Sentinel, with 20 setup and 7 used. That check becomes the test above.

**This changes analysis outputs.** Cyber Cage leaves Smokes, Nanoswarm leaves Mollies, and Arc Rose leaves Flashes. Before-page spots, league shares and labels, Track-record predictions and some Method figures move. They are regenerated and re-reviewed (§11).

### 8.2 Choosing the spot for each round

For each player and round, the ingest's timeline picks one spot. Today it takes any sentinel cast, else the standing position. After this change it takes the first sentinel **setup** cast, else the standing position. This stops a Healing Orb from becoming a readable setup. Other utility is not considered, as today.

The spot key stays the ingest's cell (the nearest callout, `cell()`), so findings and flags always use the same key. The callouts come from `src/data/maps/{map}.json` (§8.6), so a spot's name and its tape on the map always agree.

### 8.3 Findings and flags are two different numbers, on purpose

- **Finding count** (shown on After): a player's spot used in at least 3 rounds of a regulation half, counting all those rounds. *This lowers today's threshold:* `buildFindings` currently creates a finding only once a spot is flagged, which needs a 4th use. So more findings will appear, and After findings are regenerated and reviewed (§11.7). Half 1 is rounds 1–12 and half 2 is rounds 13–24. Overtime rounds are excluded from findings, because sides swap every overtime round.
- **Flag** (`TimelineCell.flag`, rule unchanged): a round where the spot had already been used in at least 3 earlier rounds of the half (`nth >= 4`). Its inputs change with §8.2, so the hidden `MatchFile.cost` rows change too.
- **The pre-registered cost test is not affected.** `experiments/readable_cost.py` reads its own files extracted from the raw GRID data and uses its own rule ("within 4 m of where they stood in ≥ 3 earlier rounds"). It never reads the ingest's flags. The ingest's flag is a callout-based approximation of the same idea, used only for the hidden cost column. If that column is ever enabled, its numbers must come from the test's own output, not from the flag.
- **Where findings are computed:** in the front end, by extending `buildFindings` in `src/lib/summary.ts`. It reads the timeline and each round's casts and positions, so one function serves real and demo data.
  - *Alternative rejected:* computing findings in the ingest. That puts the rule in both Python (ingest) and JavaScript (demo generator), the way counts drift apart.
- The ladder marks, the yellow dots and the count all render from the same `finding.rounds` array, and a unit test asserts they agree.

### 8.4 Positions

- **The snapshot:** `RoundData.positions` holds each player's last known position from events up to about 20 s into the live round (`ingest.py`, series detail). The interface labels it that way.
- **Missing positions:** today a missing player or victim position is written as `(0.5, 0.5)`. From now on the ingest writes `null`, and the front end does not draw it.
- **Kill positions:** the killer's and victim's positions recorded with each kill already exist (`kx, ky, x, y`). Replay uses them.

### 8.5 Before page: rounds behind a spot

`SpotCast` gains `x, y` (where the player stood, per round) and `use` (sentinel only). The ring and the dots are computed in the browser from `casts`, the same way as the After finding view. The ingest and the demo generator both emit these fields.

### 8.6 Maps and floor

**Map list:** `Index.maps` lists the competitive maps from valorant-api (those with callouts and a tactical description). Whether a map has games comes from the existing `OpponentInfo.gamesOnMap`, which the map picker already uses.

**Floor data:** a new dev-time script, `scripts/map-floor.py` (uses Pillow), runs once per map, whenever valorant-api changes. It reads each minimap's alpha channel and writes `src/data/maps/{map}.json`, which contains:
- the callouts, moved onto the floor where valorant-api puts them off it (Haven's C Long and C Lobby do);
- a 128 × 128 floor mask.

It also saves the minimap image itself to `public/maps/{map}.png`, so the page needs no network for its largest element. This data comes from valorant-api only, not GRID, so it may live in the repository.

**One source for callouts:** the ingest (spot names), the demo generator and the front end (tape labels) all read `src/data/maps/{map}.json`. Nothing else stores callouts.

The mask is needed whatever §12 decision 1 says, because the public build and the Home still use demo data.
- *Alternative rejected:* a hand-written table of corrected callouts. It does not scale to every map, and it gives no mask for the checks below.

**Where the mask is used:**
1. the demo generator places fake positions only on floor, jittered around side-appropriate callouts. It uses the callouts' `superRegionName` and the side's half of the map early in the round, so fake setups spread naturally;
2. a test asserts that no demo dot is off the floor;
3. a real-data check script reports any real position off the floor. Real positions are reported, never moved.

### 8.7 Assets

Minimaps are local (§8.6). Agent portraits load from valorant-api; pages preload the ones they need before the reveal starts, so no image decodes mid-animation. If a portrait fails, the player's initials show instead.

### 8.8 Types (sketch)

```ts
type Use = 'setup' | 'used';

interface RoundCast { player: string; ability: string; category: Category; use?: Use; x: number; y: number; t: number }
interface RoundPosition { player: string; x: number | null; y: number | null; alive: boolean }  // null = unknown
interface SpotCast { g: number; r: number; player: string; agent: string; ability: string; use?: Use; time: TimeBucket; t: number; x: number; y: number }
// MapInfo is unchanged; callouts and the floor mask come from src/data/maps/{map}.json (§8.6)

// computed in src/lib/summary.ts, not stored
interface Finding {
  player: string; kind: 'setup' | 'position'; spot: string; half: 1 | 2; side: Side;
  rounds: number[];        // rounds counted (>= 3)
  of: number;              // rounds in that half
  abilities: [string, number][];
  points: { round: number; x: number; y: number; counted: boolean; ability?: string; t: number }[]; // every round of the half with a known position
}
```

## 9. Accessibility and responsive layout

**Keyboard and screen readers:**
- The ladder and each filter group use a roving `tabindex`: one tab stop each, arrows move within.
- Findings and spots are buttons with `aria-pressed`.
- Map dots carry text alternatives: round, player, ability, time.
- Single-key shortcuts work only while focus is inside the board and not in a text field. Help has a "Keyboard shortcuts" on/off switch (WCAG 2.1.4).
- The event list is a polite live region while browsing. During replay it stays quiet, then announces one summary when replay stops.

**Not colour alone:**
- W and L appear as letters.
- Labels differ by shape.
- Themed text selection, caret, scrollbars and focus ring.

**Widths:**
- 1200 px and wider: three columns.
- 700–1199 px: the side panel on top, then map and ladder side by side, then the selected round.
- Under 700 px: one column. Findings come first, then the map. The ladder becomes a wrapped grid, 12 rounds per row, one row per half. Nothing on any page scrolls sideways at any width; an e2e test checks this at 390 px.
- No text smaller than 11 px.

## 10. Risks and mitigations

| Risk | Impact | Mitigation | Owner |
|---|---|---|---|
| The video cannot legally show real data (§12, decision 1) | The signature frame must come from demo data | Demo data reaches real-looking spread via the floor mask (§8.6); record on demo data if needed | Aditya, Nishanth (video) |
| Roshan rejects the redesign | Wasted build | Get his agreement on this document before building pages beyond After | Aditya |
| valorant-api is down while ingesting or demoing | Maps fall back to a lettered grid; portraits fall back to initials | Minimaps, floor data and callouts are in the repository (§8.6); portraits fall back to initials; check the network before recording | Aditya |
| The category move (§8.1) shifts labels or numbers judges have already seen | Method and Track record contradict earlier documents | Regenerate and re-review both pages; note the change on Method | Aditya |
| 58 fps missed on the UHD 620 | Visible stutter in the video | Preload images; relax labels only once per view size; cut order: replay portrait moves, then label relaxation, then ring animation | Claude (build) |
| Derived data leaks via a mockup, screenshot or log | Licence breach | Real-data files only under `~/stl-derived`; `.superpowers/` excluded from git; nothing from `/local/` in screenshots posted anywhere | Everyone |
| AI tools retain GRID data | Licence breach (§4c) | Turn off training on chat data in every AI tool used with the data | Aditya |
| Schedule (deadline 13 Jan 2027, freeze ~4 Jan) | Unfinished pages | Build order: After, Before, tokens on the other pages, then print | Aditya |

## 11. How we will know it is done

1. `npm test`, `npm run build` and `npm run test:e2e` pass. The e2e tests cover:
   - After: choose a finding, choose a round, replay, keyboard;
   - Before: filters, choosing a spot, the league toggle;
   - Track record: the scatter stays inside its frame;
   - the print layout.
2. Unit tests:
   - counts, ladder marks and yellow dots come from one array and agree;
   - every text token meets its contrast ratio on every surface;
   - every sentinel ability maps to Sentinel with the right tag;
   - no demo dot is off the floor.
3. `impeccable detect` (Impeccable's pattern scanner) reports no findings at 1440 × 900 or 390 × 844.
4. Speed: a Chrome performance trace (via Playwright) of the finding reveal and a replay, on the real Haven match, on the Dell. Average at least 58 fps, no frame over 33 ms.
5. Screenshots of every page at 1440, 1024 and 390 px, reviewed against §3's anti-goals.
6. Real-data check on all 8 Cloud9 Haven games and at least one game on every other map in scope:
   - counts match marks;
   - no position off the floor is drawn;
   - no position appears at the map centre unless it is real.
7. Track record and Method are regenerated after §8.1, and their changes reviewed.
8. Stranger test: a 30-second 1080p clip, compressed like the final video, is shown to 5 people outside the project. At least 4 must say, in their own words, that "a player kept setting up in the same place in most rounds of a half". If §12 decision 1 rules out real data, the clip uses demo data.

## 12. Open decisions

1. **The video and real data.** The licence allows showing outputs to judges (§4b) but forbids making derivatives available to third parties (§3a). If the Official Rules require a public video (for example, public YouTube), the video uses demo data. If they allow an unlisted or judges-only link, it may show the real match. Someone has to read the Official Rules' video requirement.
2. **Roshan's agreement** to replace the look in his repository, before pages beyond After are built. Push the LOQ `redesign` branch so its coach view and track-record chart fix can be compared and the team can decide what to port.
3. **Contract changes** in §8.1–8.5 go to Roshan, who wrote the ingest, for sign-off, and `docs/DATA_CONTRACT.md` is updated with them.

## Glossary

- **GRID**: the esports data provider whose event files the hackathon supplies.
- **valorant-api**: a public fan API (valorant-api.com) serving minimaps, callouts and agent images.
- **Ingest**: `scripts/ingest.py`, which turns the GRID files into the front end's JSON.
- **Setup / used**: a sentinel ability placed and left (setup) or fired in the moment (used); see §8.1.
- **Finding / flag**: see §8.3.
- **The Dell / the LOQ**: Aditya's two laptops: the Dell (Linux, Intel UHD 620, the performance target) and the Lenovo LOQ (Windows).
