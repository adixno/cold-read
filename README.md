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
