# Star Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/RichJian395/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/RichJian395/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Star Salvage — an original arcade space shooter. Pilot the salvage ship *Kestrel* through a falling rock field: blast asteroids into shards, catch the golden star shards they drop, and dodge the hunter drones that arrive from wave 3. Chain shards into a combo multiplier, grab triple-shot and shield power-ups, and survive as many waves as you can. Score at the top, lives in the corner, wave number beside them, game over with the final score — all in plain static files, no network, no libraries.

## Run it

```sh
# Serve it, then open http://localhost:8080 in a desktop browser:
node serve.ts
```

## Controls

| Action | Key |
|---|---|
| Move | Arrows / WASD / mouse |
| Fire | Automatic (hold nothing, just fly) |
| Pause | P / Esc |
| Sound on/off | M |
| Start / restart | Enter / click |

## How it was built

- `game/index.html` + `game/src/` — the whole game: canvas renderer, seeded world, waves, drones, combos, power-ups, synthesized WebAudio sound. No libraries, no network.
- `screenshots/` — 4 real captures of the game running in headless Chromium (title, early play, wave 3, game over).
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun library. Deterministic — two runs write identical bytes.
- `vendor/makefun-game.ts` — copied from the competition kit unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
