# Cold Read: frontend prototype

Clickable frontend for Cold Read (Cloud9 x JetBrains "Sky's The Limit" 2026, Category 1). Frontend only: it reads
pre-built JSON files from `public/data`. **All data in this repo is fabricated demo data.**

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (filters, summaries, flag rule)
npm run test:e2e   # Playwright: coach walkthrough + a crawl of every Demo Guide link (builds and serves the production build)
npm run build      # type-check + static build into dist/
npm run mock       # regenerate the fabricated JSON in public/data
```

## Pages

| Route | What |
| --- | --- |
| `/` | Home: pitch, label guide, demo teams, entry cards |
| `/before` | Opponent, map, side; utility heatmap vs league; filters; spot details; findings; Operator panel; "what's standard" |
| `/after` | Match picker; 24-round timeline; round minimap; readability summary; cost-test slot |
| `/report` | Printable scouting brief, one A4 page per map (`?map=all` for every map) |
| `/demo` | Demo guide: a link to every opponent/map/side, every utility filter combination, every demo match and every loading/error/empty state |
| `/methodology` | Method, tested findings with intervals, dropped ideas, limitations |
| `/track-record` | Predicted vs actual per past match, hits and misses |

Also in the app: team crests, top-bar opponent/map/match selectors, a Help modal, a legend popover, an evidence modal ("the rounds behind this spot"), a player history modal, SVG charts on Before, After, Methodology and Track record, and an Operator two-player comparison. Filters are cascading: every option offered returns data.

Selections live in the URL (`opp`, `map`, `side`, `spot`, `match`, `round`, filters), so any view is linkable.

## Demo switches

Top-right "Demo states" menu, or add to any URL: `?state=loading`, `?state=error`, `?state=empty`, `?cost=1`
(shows the "did it cost you" table with placeholder numbers; it is off by default because the cost test has not passed).

## Data

See [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md) and `src/types.ts`. Nothing here is derived from GRID match data.
Never commit match data: `.gitignore` blocks the usual file types.

## Real data (local only)

The app can run on the hackathon GRID data instead of the fabricated demo data. **The GRID data is licensed for this hackathon only and must never be committed, uploaded or put in a cloud-synced folder.**

1. Clone `cloud9esports/stl-hackathon-2026-grid-starter` somewhere that is **not** inside this project or OneDrive (default expected at `~/stl-hackathon-2026-grid-starter`, or set `STL_DATA_DIR`).
2. `pip install zstandard`, then `python scripts/ingest.py`. It reads VCT Americas 2025 (106 series) and writes derived JSON to `STL_OUT_DIR` (default `~/stl-derived`), also outside the project.
3. `npm run dev`. The dev and preview servers serve that folder at `/local/`, and the app uses it automatically. The banner then reads "GRID DATA (local only)". `npm run build` never copies it into `dist/`.
4. Demo menu → "Switch to fabricated demo data" (or `?data=demo`) goes back to the demo set. The e2e tests set `COLD_READ_DEMO=1` so they always run on demo data.

What the ingest derives: spots are clusters of ability-cast positions (supplement) per opponent, map, side and utility category; league rows come from every other team's rounds; sides, rounds, kills, Operator holders and spike plants come from the GRID feeds; the After match view is every Cloud9 map in scope; the track record rebuilds each opponent's habits from earlier games only. Maps use the official valorant-api minimaps and callouts. Site names are not in the GRID data: plant locations are clustered into S1, S2 (S3 on Haven and Lotus).

### Map data (valorant-api only, safe to commit)

`scripts/map-floor.py` writes `src/data/maps/{map}.json` (callouts, a 128 × 128 floor mask) and `public/maps/{map}.png` for every competitive map, plus `src/data/agents.json` (agent portraits). Callouts that valorant-api places just off the floor are moved onto it (at most 24 px on the 1024 px image); callouts further off are kept in place and listed in `offFloor`, because that usually means the map's coordinates are off. Re-run when valorant-api changes:

```bash
pip install pillow
python3 -I scripts/map-floor.py
```
