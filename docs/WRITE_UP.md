# Cold Read: write-up

Cloud9 x JetBrains "Sky's The Limit" 2026, Category 1 (VAL/GC).
[Live demo](https://adixno.github.io/cold-read/) (fabricated data) · [Code](https://github.com/adixno/cold-read)

## The problem

Before a match, coaches scrub through footage to learn where an opponent puts their trapwires. A heatmap can save that
time, but it leaves two questions open. Is this spot a habit of *this* team, or does everyone play the map that way? And
is it based on forty rounds or four?

There is a second problem closer to home. The opponent is studying Cloud9 too, and it is hard to see your own patterns.

## What Cold Read does

**Before the match** shows where an opponent uses utility on a map, next to what the rest of the league does there. Every
spot gets one of three labels:

- **Their habit:** they do it clearly more than the league. Prepare for it.
- **Standard:** they play it like everyone else. Don't spend prep time on it.
- **Too few rounds:** not enough evidence to say.

Coaches filter by side, utility type, player or agent, and time in the round. Picking a spot shows the rounds behind it.
An Operator panel shows who holds the weapon, how often, and on which side, and a map shows where they stand with it in the
first 20 seconds, from 20 to 40, and later. One click makes a printable page per map.

**After the match** turns the same question on Cloud9. It lists every place where one of our players repeated a setup or a
standing spot in three or more rounds of the same half, then shows those rounds on the map and replays them.

## What it finds in the real data

These come from the VCT Americas 2025 matches in the GRID data.

**Scouting MIBR on Haven, defence (5 games, 55 rounds).** Cold Read marks two sentinel habits, both from cortezia's Cypher:

| Setup | MIBR | Rest of the league | Label |
| --- | --- | --- | --- |
| Cyber Cage, cast from C Site | 48 of 55 rounds (87%) | 43% | Their habit |
| Trapwire, cast from C Garage | 43 of 55 rounds (78%) | 40% | Their habit |
| Trapwire, cast from C Window | 14 of 55 rounds (25%) | 26% | Standard |
| Trapwire, cast from B Site | 13 of 55 rounds (24%) | 25% | Standard |

40 of the 43 C Garage trapwires go down in the buy phase. So a coach can plan to clear C Garage from the first second of
the round, and can skip preparing for C Window. Part of the gap is agent choice, since MIBR had a Cypher in every one of
these games and not every team does.

**KRÜ's Operator on Icebox, defence (5 games).** keznit held it at B Yellow in 10 of 18 rounds in the first 20 seconds. From
20 to 40 seconds that drops to 3 of 17. So B Yellow is worth checking early, and later in the round the same player
was spread over several places.

**Scouting ourselves on Icebox.** On 18 April 2025 against G2, neT set up at Mid Boiler in 11 of the 12 defence rounds of
the first half. Eight days later, against Evil Geniuses, it was 11 of 12 again. Mid Boiler is a common place for a
Killjoy turret, so this is not a mistake by itself. It is something the next opponent can count on, and now the coach
knows it too.

## How it works

1. `scripts/ingest.py` reads the GRID event files and the ability supplement: 106 series, 265 maps, 5,559 rounds and
   134,142 ability casts.
2. For the Operator, `scripts/operator_tracks.py` follows whoever has it when the buy phase ends, until they die, and notes
   where they stood at about 10, 30 and 50 seconds.
3. For each opponent, map, side and utility type, nearby casts are grouped into spots and named after the closest callout.
4. Each spot gets two numbers: the share of the team's rounds that used it, and the same share for every other team.
5. A spot is a habit when it has enough rounds (8 with five or more games on the map, 12 with three or four), is at least
   10 points above the league, and is at least 1.4 times the league's share. With fewer than three games on a map, no spot
   can be called a habit.
6. The website only reads the resulting files. There is no server, so it opens fast and has nothing to break on match day.

## Does it hold up?

A label is only useful if the team does it again, so I tested that using earlier games only.

**Does team history add anything to the league average?** Yes, a little. Adding it put 34.2% of a team's sentinel casts
in the predicted top five spots, against 31.0% for the league average alone. That is **+3.2 points (95% range 2.7 to 3.7)**
over 5,386 cases. Settings were chosen on 2025 games and scored once on 2026 games, mostly Game Changers.

**Do the pages' predictions come true?** For each game in VCT Americas 2025, Cold Read rebuilt the opponent's spots from
the games before it, then compared them with what happened. It landed within 10 points **614 times out of 1,850 (33%)**.
Guessing the league average landed 493 times (27%). The lead is 6.5 points, with a 95% range of 2.8 to 10.5 counted by game
and 1.4 to 12.0 counted by team. With only 11 teams, I read that as a lean, not proof. Two predictions in three still miss
by more than 10 points, which is why the app always shows round counts. I added this check after a smaller one, on
Cloud9's own matches only, came out nearly level (48 hits against 45).

After the match makes no predictions. It counts what happened.

## What I dropped

These sounded good and failed their tests, so they are not in the product:

- **"This habit cost you the round."** Defenders who went back to a spot did not measurably die first more often.
- **Teams that play alike** as a stand-in for missing data. Worse than the league average.
- **A player's history on earlier teams.** It helped by 0.7 points, below the 1 point I had asked for in advance.
- **Weighting recent games more.** No real difference.
- **Predicting Operator spots.** A team's usual Operator spot predicted the next game worse than the league average. The
  Operator map therefore shows counts from past rounds and makes no prediction.

## Limits

- The data says where a player stood when casting, not where the ability landed.
- Weapon swaps during a round are not in the data, so the Operator map can miss one that was picked up or handed over.
- Positions exist only when something happens, so the replay shows points, not movement.
- It is for prep and review. The 2026 Game Changers rules don't allow devices or notes in the match area.
- The public demo uses invented teams, because the GRID data can't be republished. The README explains how to run the real
  data from the hackathon's data repository.

## Tools

- **WebStorm**: the repository opens as a WebStorm project with shared run configurations for the dev
  server, unit tests, browser tests, production build and demo data.
- **Claude Code** wrote most of the code. I set the direction, picked layouts from mockups and decided what to drop.
  [The daily log](AI_WORKFLOW.md) has the details.
- **React, TypeScript and Vite** for the site, **Python** for the data, **Vitest and Playwright** for the tests.

Roshan built the initial prototype and the first version of the data script.
