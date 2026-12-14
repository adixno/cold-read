# EGM Stage 7: Critic Review, style reviewer

Target: docs/superpowers/specs/2026-12-14-tactical-board-design.md (whole file). Totals: 0 Blocker, 9 Major, 9 Nit.

## Major
1. §2/§3 "product is frozen; only presentation changes" vs §8 (flag rule 4th→3rd use, sentinel recategorisation change counts). Reword: analysis claims and pages unchanged; §8 changes some counts and categories.
2. Goal 4 (real data drives the video) vs anti-goal (no derived data in any upload). Needs one rule, licence-checked.
3. Goal 2 "map is the hero on every analysis page" / §7 "all analysis pages share one frame" false for Track record and Method. Scope to After and Before.
4. Goal 7 "60 fps every animation" vs §10 test "avg ≥ 58 fps, no frame > 33 ms" for reveal and replay only. Make them match.
5. §6 contrast "verified" is future tense; hand-calculated --t3 #858079: 4.6:1 on --bg, 4.5:1 on --s1, 4.1:1 on --s2, 3.6:1 on --s3. Add a build-time check; restrict or lighten --t3.
6. §7.5 yellow "prints dark enough in greyscale": unproven (#f2c94c is near white in greyscale). Add a dark outline for print or measure.
7. Goal 6 vs §8.4 vs §7.2: three scopes for maps. One sentence: every valorant-api map listed; maps without games disabled.
8. Unmeasurable aims in §1 and the judge test without an expected answer. Tie aims to checks; define the pass.
9. Undefined references (Impeccable, council scores, LOQ, GRID, GC 2026, the Dell, setup/used bug, JetBrains); §7.1 defers to a git-ignored mockup. Glossary or first-use parentheticals; make §7.1 normative.

## Nit
10. "readable" vs "predictable": define once.
11. Finding rule worded three ways; "standing spot" undefined.
12. "signature" used for three things.
13. Veto's ultimate = evolution: say once.
14. §8.1 "verified by evaluating the category map": name the check.
15. "at most ~11 px" contradicts; "≈ 176 px".
16. Brief terms ("match-day sharp", "monospace as costume").
17. §1 hedges and vague phrasing.
18. §6 motion justification vague.
19. §12 "anything worth keeping" has no owner.
