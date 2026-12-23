# Data contract (draft for agreement with the estimates owner)

TypeScript source of truth: `src/types.ts`. Files are static JSON under `public/data/`.

| File | Type | Notes |
| --- | --- | --- |
| `index.json` | `Index` | opponents, maps, matches, `features.costTest.enabled` |
| `scouting/{opponent}_{map}.json` | `ScoutingFile` | one per opponent + map; both sides |
| `matches/{id}.json` | `MatchFile` | one per reviewed home match |
| `methodology.json` | `MethodologyFile` | findings, dropped ideas, limitations |
| `trackrecord.json` | `TrackRecordFile` | predicted vs actual per past match |

Conventions the frontend assumes (please confirm or change):

- Coordinates are normalised 0..1, origin top-left, same frame as the minimap image.
- `Spot.label` (`habit` | `standard` | `too_few`) is supplied. The frontend never computes it or its thresholds.
- `Spot.casts` is the list of rounds behind a spot (game, round, player, agent, ability, time bucket, seconds, and `x`/`y`: where the player stood when they cast, 0..1 of the minimap, `null` if unknown; sentinel casts also carry `use`: `setup` or `used`, from the ingest's `SENTINEL_USED` list). `Spot.rounds` must equal `casts.length`, with at most one cast per (game, round). Filters recompute everything from `casts`.
- `Spot.leagueRows` slices the league share by agent, ability and time bucket, so the league map follows the same filters. A player filter uses that player’s agent (from `ScoutingFile.roster`).
- `ScoutingFile.rule` documents the demo label rule (minimum rounds by games on the map). Teams with fewer than 3 earlier games are always `too_few`.
- `ScoutingFile.games` lists the earlier games the rounds come from.
- `Operator.holds` has one row per Operator round, player and time window (`t0_20`, `t20_40`, `t40p`): where the holder stood at the snapshot nearest 10, 30 or 50 s, and the nearest callout. The holder is whoever had the Operator when the buy phase ended, until they died.
- Time buckets: `buy`, `t0_20`, `t20_40`, `t40p`.
- `RoundData.half` is 1, 2 or 3 (overtime). Round data also carries `operator` holders, `spike` (plant site/time/outcome) and `endReason`.
- Timeline flags (`TimelineCell.flag`) are supplied, using the rule "spot already used 3+ times that half" (so `nth >= 4`). Halves are rounds 1-12 and 13+.
- Ability positions are where the ability was cast from, not where it landed.
- `features.costTest.enabled` stays false until the pre-registered cost test passes. `MatchFile.cost` numbers in the demo are placeholders.
- Figures in `methodology.json` come from the 10/11 Dec documents and are marked `pending_verification`.
