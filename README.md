# Emberfall Ridge

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/PixelFoundryLab/emberfall-ridge/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/PixelFoundryLab/emberfall-ridge/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game built for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

**Survive five nights on Blackpine Ridge.** You are Wren, the last ranger of a
snowed-in pine valley. The supply road is shut, the dawn patrol arrives on the
morning of day six, and the wolves come out every night. Gather, build, and hold
the fire.

## How to play

- **WASD / arrow keys** — move. **Mouse click** — aim and swing.
- **E** (hold) — gather: chop pines for wood, break creek stones, pick berries.
- **Space** — attack with your spear (or bare hands, if you have nothing better).
- **Q** — eat berries or meat. **F** — feed the fire with wood.
- **B** — open the craft panel. **1–5** — craft: campfire, lean-to shelter, torch, spear, snare.
- **P / Esc** — pause.

## The route

The valley is one gathering loop, and the HUD objective line always shows the
next step: the pine grove in the south-west for wood, the creek stones in the
east, the berry thicket in the north, and the old ranger outpost in the
north-east. Spend the day gathering; spend the night in the firelight.

## The systems

- **Day and night** — ~75 s of gathering light, ~45 s of wolf dark. Dusk and
  dawn slide between them; snow falls harder at night.
- **Hunger and warmth** — hunger always drains; cold bites at night away from
  the fire. Eat, and stay warm, or your health follows.
- **Crafting answers the danger** — the campfire's glow keeps wolves at the
  edge, the lean-to heals you at dawn, the torch pushes wolves back, the spear
  lets you fight, and a snare on a rabbit trail brings meat and hide.
- **Wolves** — more come each night, circling the firelight and lunging at any
  ranger who strays from it. On night five an alpha leads the pack.
- **Rabbits** — they wander the meadows and bolt from danger; a snare catches
  what patience cannot.

## The end

Hold all five nights and the dawn patrol finds your fire still burning. Fall,
and the snow keeps what it takes. Score: nights survived, wolves driven off,
and stores banked.

## Running it

Serve `game/` with any static server — `node serve.ts` puts it on
http://localhost:8080 — and open it in a desktop browser. No network requests,
no build step, no files outside `game/`. Sound is synthesised in code
(WebAudio); there are no audio files.

## Screenshots

`shots.json` names the four staged scenes: night three at the campfire (cover),
a bright day gathering at the creek, dusk building the lean-to, and dawn after a
survived night. Each is a real render of the game's own code, staged by
`game/src/shots.js` from a fixed seed.
