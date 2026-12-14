# EGM Stage 8: Intermediate Zoom Out Review (on draft v2)

Verdict: REVISE (minor). No blockers. Additions (contrast test, shortcut switch, print hatching, risks table, glossary, floor mask, overtime exclusion, null positions, kill-position replay, findings in the front end) judged small and justified.

## Major (all resolved in draft v3)
- M1. Findings threshold drops from a 4th use (buildFindings needs a flag) to 3 rounds without saying so. v3: stated in §8.3, After findings added to the regenerate-and-review check.
- M2. §8.2 changes the flag's inputs; "then other utility" was new behaviour and contradicted §2; claim that the flag is the cost test's definition was wrong. v3: "other utility" dropped; §8.3 says the pre-registered test (readable_cost.py) reads its own extracted data with a 4 m rule and never reads the flag; the hidden cost rows change.
- M3. Three callout sources. v3: one source, src/data/maps/{map}.json, read by ingest, demo generator and front end; MapInfo unchanged.

## Nits (resolved in v3)
N1 abilityId dropped. N2 minimap images saved locally by map-floor.py. N3 Pillow added to README changes. N4 scatter: one guard (Playwright). N5 "round panel" wording. N6 status moved to header. N7 grey dots may fall inside the ring, stated. N8 mask justified regardless of decision 1.

## Earlier findings
All resolved or turned into §12 open decisions (video and real data; Roshan's agreement; contract sign-off).
