# EGM Stage 7: Critic Review, design critic

Verdict: revise before approval (2 blockers, 9 major, 6 nits).

## Blockers
B1. Video plan vs GRID licence (Goal 4 vs anti-goal; also the §10 judge clip and §7.6 Home still). Record on demo data, or get written permission and link it.
B2. Before page "rounds behind it" needs per-cast x,y and `use` on SpotCast (types.ts has neither). Add §8.8; update DATA_CONTRACT and generate-mock.

## Major
M1. Changing the flag rule changes the pre-registered cost test (cost rows built from flag). Keep flag on the pre-registered definition; give findings a separate field.
M2. "Product is frozen" false for Before, Track record, Method after the category move. Say so, list what moves, add a regenerate-and-review check.
M3. Finding rule underspecified: which casts (setup only?), standing spots or not, spot identity (callout cell vs distance), ring formula, invariant that hits are inside and others outside.
M4. Overtime: half 3 mixes sides (sides swap every OT round). Exclude OT from findings or define per side.
M5. Positions = last known position by ~20 s; missing -> (0.5, 0.5) phantom dots. Label correctly, emit null, close §8.6.
M6. No Risks & Mitigations section (valorant-api down -> lettered-grid fallback, team rejects look, schedule, licence leak via mockups, Riot assets in public/, UHD 620 target).
M7. Alternatives rest on unlinked scores and a person's preference; no alternatives for §8 architecture.
M8. Yellow #f2c94c prints as light grey (luminance ~0.61). Black outline plus dark fill or hatching in print; greyscale print check.
M9. Single-key shortcuts vs WCAG 2.1.4 and text inputs: scope to board focus, add an on/off control.

## Nits
N1. --t3 ~3.6:1 on --s3: restrict or lighten.
N2. aria-live during replay floods screen readers: announce a summary when replay stops.
N3. Competitive maps only.
N4. Real-data mockup ignore rule not in .gitignore; move it outside the repo or add an explicit rule.
N5. RoundCast type lacks `use`; generate-mock must emit findings/abilityId/use for e2e on demo data.
N6. Floor detection method unspecified; real positions only checked or also snapped?
