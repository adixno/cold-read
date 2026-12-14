# EGM Stage 6: Comprehension Test

Target: docs/superpowers/specs/2026-12-14-tactical-board-design.md (FeatureRange: whole file; DetailedRange: N/A)
Reviewer: egm-comprehension (fresh context, document only)

## What this proposes
A front-end-only redesign ("tactical board") of Cold Read: the real minimap is the main element of every analysis page, rounds in a ladder beside it, findings in a side panel. Dark palette with one yellow meaning "an opponent could read this", one typeface (Archivo), a 10 px cut corner marking the selected thing. Signature moment: a ring draws itself and one dot per round of the half lands inside it ("8 of 12"); the same component is reused on Before the match. Data changes: all sentinel abilities in Sentinel with a setup/used tag; findings computed once in the ingest with one rule (3+ rounds in a half); ability ids stored; every map from valorant-api with floor-snapped callouts; assets cached offline; plausible demo positions. Done = e2e pass, frame budget on UHD 620, counts match dots on real data, 5-person judge test.

## How the existing system works, per this document
Static React/Vite site, no backend, five views (After, Before, Track record, Method, printable report). Current look borrowed from Dispatch (Rajdhani/Montserrat), a 120-cell grid that breaks keyboard use. scripts/ingest.py turns licensed GRID data into files under ~/stl-derived (served at /local/); the public build uses fabricated data from scripts/generate-mock.mjs. The front end derives findings from a timeline using flag nth >= 4. RoundCast stores display names (cause of a setup/used bug). Some sentinel abilities filed under Smokes, Mollies or Flashes.

## Findings
1. Major. Goal 4 vs anti-goals/licence: "real GRID data drives ... the video" while the anti-goals forbid derived data in "any upload". State which data the final video shows and why that complies.
2. Major. 7.1 points to a git-ignored, local-only mockup; the text must stand alone or say how to get it.
3. Major. "council" and "Impeccable critique" / `impeccable detect` are used for verdicts and done-criteria but never defined.
4. Major. Hackathon context never introduced (which hackathon, judges, Cloud9's role, whose team "our own" is).
5. Major. Existing structures (timeline, flag/nth, MatchFile, Index, RoundCast, RoundData) named without description; unclear whether nth counts setups or rounds.
6. Major. "Operator" and "What's standard" (7.2) not described.
7. Major. Repositories and branches (Roshan279/cold-read, nish-nthm/coldread, tactical-board, LOQ redesign) not related; base and PR target unclear; "LOQ" undefined.
8. Nit. "GC 2026 rules" not expanded; why in-match use is forbidden.
9. Nit. "pre-registered cost test" not explained.
10. Nit. Label thresholds not stated or pointed to.
11. Nit. Track record "predicted share"/"actual share" and hit rule undefined.
12. Nit. 7.1 "the rule line" refers forward to 8.2.
13. Nit. "dot-relaxation" (11) vs "nudged apart" (7.1): use one term.
14. Nit. Goal 5 "Veto's ultimate" = 8.1 `evolution` not stated.
15. Nit. Section 9 "round panel" vs 7.1 where round details are in the side panel.
16. Nit. Ring "real spread + margin" undefined although section 11 says 6-9 are decided.
17. Nit. "setup/used bug" and "120-cell grid" named without description.
