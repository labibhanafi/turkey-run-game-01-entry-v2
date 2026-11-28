# The Great Turkey Escape v2

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/labibhanafi/turkey-run-game-01-entry-v2/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/labibhanafi/turkey-run-game-01-entry-v2/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving is tonight — and **you** are the main course. Run the turkey through
the Farmyard, the Barn and the Kitchen, outrun the farmer, dodge the carving
knives, mind the oven, outwit the **boss chef**, and reach **300 metres** to
escape dinner.

An entry for [make.fun's turkey escape game bounty](https://make.fun/c/turkey-run-game-01).
Version 2 of [v1](https://github.com/labibhanafi/turkey-run-game-01-entry), rebuilt
from scratch in a fresh session to fix everything the v1 screenshots showed:
the "HIDE — press H" hint printed three times per frame (now at most once, only
when the turkey stands close to a haystack, never on the title screen), a flat
Farmyard chase (now a close chase with the farmer 120 px behind a mid-dash
turkey, a bladed knife falling, power-ups in frame and a SPOTTED! banner), an
ambiguous Kitchen frame (now the boss chef charges while the turkey jumps a
puddle under a horizontal knife), a bare title (now with a feature strip and
the turkey and farmer flanking the panel), and an escape screen that hid the
turkey behind the oven (now the turkey runs free in the open with confetti
and feathers). The caught/game-over screen is in the game with its own panel
(score, distance, stage, best, restart).

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step, no downloads.

| Key | Action |
| --- | --- |
| ← → / A D | Run left and right |
| Space / W | Jump over hay bales and flying knives |
| Shift / X | Dash (2s cooldown) |
| H / ↓ | Hide in a haystack — the farmer starts searching |
| P / Esc | Pause (help screen) |
| M | Mute / unmute |
| Enter / click | Start, restart |

## What is in the game

- **Farmer AI, three states** — he *chases* the turkey when he sees it,
  *searches* the haystacks when it hides, and *corners* it near the escape edge.
- **Boss chef** (`src/boss.js`) — patrols the Kitchen, telegraphs with a shout,
  charges with his cleaver raised, and staggers dizzy when the charge misses.
  Dodging a charge pays +50 points.
- **Three stages** — Farmyard → Barn → Kitchen, each with its own backdrop,
  hazards and hunter; the Kitchen adds the oven (damage-over-time heat zone)
  and the boss chef.
- **Five power-ups** — corn (+25), golden corn (+125), feather shield (blocks
  one hit), golden wings (speed, 4s), chilli dash (instant dash burst + fresh
  dash). Active powers show as icons with timers in the HUD.
- **Particles** (`src/particles.js`) — feathers on hits, confetti on escapes
  and stage clears, dust on dashes and landings.
- **Full HUD** — score, distance, lives (hearts), stage name + stage pips
  1-2-3, escape progress bar, best score, dash status, sound status.
- **Procedural sound** (`src/audio.js`) — gobbles, knife whooshes, the spotted
  alarm, the chef's shout, and a looping harvest-reel melody; all WebAudio,
  no audio files.
- **Screens** — title (with feature strip), play, pause/help, caught and
  escaped, each with restart. Best score, best distance and escape streak are
  kept between visits.
- **Farmyard life** — pumpkins (one jack-o'-lantern), corn stalks, drifting
  birds, clouds and a sunset; the Kitchen has a readable pot rack, a dinner
  table set for tonight, and a big flaming oven.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`,
  vanilla canvas 2D, no engine, no external assets).
- `screenshots/` — four real renders of the game (title, Farmyard chase,
  Kitchen boss fight, escaped).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
