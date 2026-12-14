# EGM Stage 7: Critic Review, structural reviewer

Target: docs/superpowers/specs/2026-12-14-tactical-board-design.md. Standard: feature-spec-standard. Verdict: does not pass yet (2 Blockers, 7 Majors, 7 Nits).

## Blockers
- B1. No Risks & Mitigations section (required). Missing: valorant-api down/changed, §8.6 answer differs, Roshan disagrees, 60 fps missed, demo data spotted as fake, accidental GRID licence breach. Add a table Risk | impact | mitigation | owner.
- B2. Goal 4 (real data in the video) conflicts with the licence anti-goal and §4; §10's clip shown to 5 people has the same problem. Pick one rule or cite the licence clause.

## Majors
- M1. Alternatives rejected on authority (council scores, "the user asked") not trade-offs; §8 technical choices (findings in ingest, offline assets, floor snapping) have no alternatives.
- M2. §7.1 delegates to a git-ignored mockup with licensed data; make the text normative or add a demo-data screenshot.
- M3. Undefined terms (Impeccable, council, LOQ, Dispatch, GC 2026, the Dell, data owner / whoever owns the ingest / estimates owner).
- M4. Map scope differs (Goal 6, §8.4, §7.2); valorant-api includes non-competitive maps. Define once.
- M5. New flag threshold not stated (nth >= 3?) and DATA_CONTRACT.md not listed as changing; needs owner sign-off in §12.
- M6. Overtime not covered by "per half" rule (RoundData.half 3; contract says halves 1-12 and 13+). Define.
- M7. Schema changes only in prose; add TypeScript sketch of Finding, RoundCast and MapInfo additions.

## Nits
- N1. §3 and §6 subdivisions should be H3s.
- N2. §5 table blank header; two rows "Chosen".
- N3. §11 says 6-9 decided but 8.6 open.
- N4. Implementation status inside design text (§8.1).
- N5. "27 + Veto's ultimate" vs "27 + evolution".
- N6. Header metadata (author, approvers, repo/PR).
- N7. Public references not links.
