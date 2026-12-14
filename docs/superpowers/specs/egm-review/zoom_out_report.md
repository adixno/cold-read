# EGM Stage 5: Initial Zoom Out Review

## Zoom out (egm-zoom-out)
Verdict: REVISE. Context check passes; visual direction focused. Section 8 is the weak part.

### Blocker
B1. §8.1/8.2 change the analysis although §2/§3 say the product is frozen.
- Flag rule: today nth >= 4 (ingest.py:673; DATA_CONTRACT "spot already used 3+ times that half"). "3 or more rounds" lowers the threshold: more findings, and the cost test's flaggedRounds (ingest.py:678-686) changes, breaking its pre-registration.
- The timeline picks any category == 'sentinel' cast (ingest.py:652) without checking `use`, so a Sage healing orb can already become a flagged "setup" on the branch.
- Recategorising cyber cage, nanoswarm, arc rose moves league shares, Habit/Standard labels, track record and method numbers.
Fix: state the threshold and whether it changes; if it changes, call it an analysis change, rerun track record/method, owner sign-off. Exclude use == 'used' from setup findings. Or keep the old rule.

### Major
M1. §2 "(or standing spot)" vs §8.2 sentinel-only rule; summary.ts builds position and utility findings today. Dropping standing spots is a product change.
M2. Findings in the ingest splits one rule across ingest.py and generate-mock.mjs. Simpler: extend buildFindings in src/lib/summary.ts to return per-round positions from rounds[].casts.
M3. Floor snapping needs PNG decoding (new dependency) not scoped. Simpler: hand-written override table per map, checked visually.
M4. Demo "reachability" model is unscoped. Simpler: use superRegionName / side's half for early-round fabricated positions.
M5. Depends on Roshan's agreement and the §8.6 answer; resolve before building.

### Nit
N1. Index.maps: every valorant-api map + hasData + transform is YAGNI (gamesOnMap already disables; ingest converts coords). Add only callouts to MapInfo.
N2. Asset caching solves an unstated problem; state it (offline recording) or drop.
N3. use and abilityId duplicate; SENTINEL_USED in the ingest is the only source.
N4. Dot relaxation depends on render size; belongs in the view only.
N5. Method, Track record, Print, Demo guide only need new tokens and fonts, not the board layout.
N6. Check Playwright/Chrome tracing before writing a frame-timing script.
N7. README outdated about minimaps.

## Inventive catalyst (egm-inventive-catalyst, Mode: REVIEW)
False compromises found (data layer); visual system balanced.

1. Major. §8.2 rewrites the flag rule to match findings, but they are different concepts: a finding = spot in 3+ rounds of the half (includes the first three); the flag (nth >= 4, ingest.py:673) marks rounds after the spot was already readable, and the pre-registered cost test (ingest.py:677-686) uses flagged rounds only. Changing it redefines the cost test. Also timeline spots are grid cells (cell(), ingest.py:655-659) while findings are named by callout, so counts can drift. Fix: one per-player per-half sequence of setups with one spot key; derive finding.rounds (count) and each round's nth (flag, unchanged at >= 4). Say the two are separate on purpose.
2. Major. §8.6 is answerable from the code: positions = last event-sampled position at or before ~20 s into the round (ingest.py:562-567), can be stale; "where everyone started" is wrong. Missing positions become (0.5, 0.5) for players (626-627) and kill victims (616-618): an impossible centre dot. Replay animates kills while portraits stay at ~20 s positions. Fix: emit null instead of 0.5 and show "position unknown"; during replay move killer and victim portraits to kill coordinates; label "positions about 20 s into the round".
3. Major. Goal 4 (real data in the video) vs licence anti-goal: decide; if not permitted, record the video on demo data and §8.7 plausibility becomes critical path.
4. Major. Fabricated positions exactly on snapped callouts are a tell and make ring radius degenerate. Fix: build a floor mask from the valorant-api minimap once (licence-clean) and reuse it for snapping, jittered mock positions, relaxation constraint, and a CI "no dot off the floor" check.
5. Nit. Relaxing dots by up to 11 px on a 390 px map can push a hit outside its ring. Fix: keep dots at true coordinates, relax only the number labels (leader tick), constrain to mask and ring, render count, dots and ladder from the same finding.rounds.
6. Nit. Track record scatter: use one shared [0,1] domain, square plot, so the diagonal stays honest and points cannot leave the frame.
