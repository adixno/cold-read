# Cold Read

A VALORANT review and scouting tool for coaches, built for Cloud9 x JetBrains "Sky's The Limit" 2026 (Category 1).
Every claim on screen shows the rounds it rests on.

**[Open the live demo](https://adixno.github.io/cold-read/)** (fabricated data, no install) ·
[Write-up: the problem, the method, what was tested](docs/WRITE_UP.md) · [How AI was used](docs/AI_WORKFLOW.md)

- **After the match:** where our own team got readable. A finding is one player using the same setup or standing
  spot in 3 or more rounds of one half; pick it to see every round of that half on the map, then replay any round.
- **Before the match:** how an opponent plays a map, side by side with the league. Each spot is labelled
  *Their habit*, *Standard* or *Too few rounds*, and a printable one-page brief comes out of it.

![After the match: one player's setup spot in 6 of 12 attack rounds, with the round list and replay](docs/screenshots/after.jpg)

| Before the match | Scouting report |
| --- | --- |
| ![Before the match: opponent spots on Haven with filters and the habit list](docs/screenshots/before.jpg) | ![Printable scouting report, one A4 page per map](docs/screenshots/report.jpg) |

Screenshots use the fabricated demo data that ships in this repo.

## What was tested

Before the match blends the league average with the team's own history. In a backtest on the GRID data
(tuned on 2025 games, scored once on 2026 games, attack and defence kept separate), that blend put 34.2% of a team's
sentinel casts in the predicted top 5 spots against 31.0% for the league average alone: **+3.2 points, 95% range
+2.7 to +3.7** (5,386 cases). The Method page lists this, the ideas we tested and dropped, and what we don't claim.
After the match is a readability review: it counts what happened and makes no prediction, so it has no measured gain.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run test:e2e   # Playwright browser tests on the demo data (builds and serves the production build)
npm run build      # type-check + static build into dist/
npm run mock       # regenerate the fabricated JSON in public/data
```

The app is a static site: it reads JSON from `public/data` (demo) or from a local folder derived from the GRID data
(below). `.github/workflows/pages.yml` publishes the demo build to GitHub Pages when run by hand from the Actions tab.

## Pages

| Route | What |
| --- | --- |
| `/` | Home: our last match's top finding, and the two ways in |
| `/after` | Match picker, findings, round list, map of every round in a finding, round replay |
| `/before` | Opponent, map, side; spots against the league; filters; spot details with the rounds behind them; Operator |
| `/report` | Printable scouting brief, one A4 page per map (`?map=all` for every map) |
| `/track-record` | Each past Cloud9 match: what the habits predicted and what the opponent did |
| `/methodology` | How labels are made, tested findings with ranges, dropped ideas, limitations |

Every selection lives in the URL (`opp`, `map`, `side`, `spot`, `match`, `finding`, `round`, filters), so any view
can be linked. Team tools (loading, error and empty states, data switch, a page linking every state) appear after
opening any page with `?dev=1`; `?dev=0` hides them.

## Data

See [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md) and `src/types.ts`. The data in `public/data` is fabricated.
Never commit GRID match data: `.gitignore` blocks the usual file types.

## Real data (local only)

The app can run on the hackathon GRID data instead of the fabricated demo data. **The GRID data is licensed for this hackathon only and must never be committed, uploaded or put in a cloud-synced folder.**

1. Clone `cloud9esports/stl-hackathon-2026-grid-starter` somewhere that is **not** inside this project or OneDrive (default expected at `~/stl-hackathon-2026-grid-starter`, or set `STL_DATA_DIR`).
2. `pip install zstandard`, then `python scripts/ingest.py`. It reads VCT Americas 2025 (106 series) and writes derived JSON to `STL_OUT_DIR` (default `~/stl-derived`), also outside the project.
3. `npm run dev`. The dev and preview servers serve that folder at `/local/`, and the app uses it automatically. The banner then reads "GRID DATA (local only)". `npm run build` never copies it into `dist/`.
4. `?data=demo` goes back to the demo set (or the team-tools menu in the top bar, shown after opening any page with `?dev=1`). The e2e tests set `COLD_READ_DEMO=1` so they always run on demo data.

What the ingest derives: spots are clusters of ability-cast positions (supplement) per opponent, map, side and utility category; league rows come from every other team's rounds; sides, rounds, kills, Operator holders and spike plants come from the GRID feeds; the After match view is every Cloud9 map in scope; the track record rebuilds each opponent's habits from earlier games only. Maps use the official valorant-api minimaps and callouts. Site names are not in the GRID data: plant locations are clustered into S1, S2 (S3 on Haven and Lotus).

### Map data (valorant-api only, safe to commit)

`scripts/map-floor.py` writes `src/data/maps/{map}.json` (callouts, a 128 × 128 floor mask) and `public/maps/{map}.png` for every competitive map, plus `src/data/agents.json` (agent portraits). Callouts that valorant-api places just off the floor are moved onto it (at most 24 px on the 1024 px image); callouts further off are kept in place and listed in `offFloor`, because that usually means the map's coordinates are off. Re-run when valorant-api changes:

```bash
pip install pillow
python3 -I scripts/map-floor.py
```

## Licence

Code: MIT, see [LICENSE](LICENSE). Minimaps, callouts and agent icons come from valorant-api.com. Match data is provided by GRID and is not in this
repository.

Cold Read isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially
involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or
registered trademarks of Riot Games, Inc.

## Credits

Initial prototype and first version of `scripts/ingest.py` by Roshan (Roshan279), in the original repo this one continues from.
