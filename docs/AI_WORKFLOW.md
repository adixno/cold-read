# AI and JetBrains workflow log

One line per day.

- 2026-12-11: Frontend prototype scaffolded with Claude Code (React + Vite + TypeScript, mock-data generator, pages, unit and Playwright tests). To be opened and continued in WebStorm.
- 2026-12-11 (later): Added team crests, modals/popovers, SVG charts, per-map schematics, cascading filters, evidence lists (rounds behind each spot), five demo matches and a Demo Guide page, with a link-crawl e2e test.
- 2026-12-14: Design doc and plan first, then After the match rebuilt from them in small commits (Claude Code). The "what it cost you" column was removed because its test, set up before looking at the result, failed.
- 2026-12-15: Before the match, Home, Method and the printable report rebuilt. The Before layout was picked from mockups. Callouts and floor masks generated from valorant-api so labels sit on the real map.
- 2026-12-18: AI review passes on wording, empty states and plurals; MIT licence and the GitHub Pages demo build.
- 2026-12-21: WebStorm run configurations committed (dev server, unit tests, browser tests, build, demo data). A league-average baseline added next to every past prediction, to check the tool against the lazy guess.
- 2026-12-22: Six AI reviewers, each with one brief (motion, accessibility, performance, mobile, statistics, interface). The statistics pass found that the past-match check was using later games; it was fixed and the numbers re-run.
- 2026-12-23: Phone filters moved above the map, after comparing two mockups. A new browser test caught a label running out of its button before it shipped. The official rules were re-read against the app, which led to the Operator map: where the holder stands, by time in the round.
