# Emberfist — Duel at Dusk

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dunz72/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dunz72/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for the [make.fun best-two-player-fighting-game-20261129-1200 bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200). Two original fighters duel on a rooftop at dusk: **Kestrel**, the tall crane striker — quick feet, long reach, a lunging Gale Rush special; and **Bison**, the short ox brawler — slow, heavy, with a ground-rolling Quake Slam shockwave you have to jump.

## How to play

Serve it locally and open it in desktop Chrome:

```
node serve.ts
# http://localhost:8080
```

- **Player 1** — A/D move · W jump · S block · F jab · G kick · H special (when the meter is full)
- **Player 2** — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special
- **C** toggles a CPU driver for Player 2 · **R** rematches after a win · **Esc** back to the menu

Best of 3 rounds, 60-second timer. Jab is fast and short, kick is slow and
long, each special is unique — and landing hits charges your special meter.
Hits freeze the action for a frame (hit-stop), heavy hits shake the screen,
blocks spark and take chip damage.

## How it is built

Vanilla JavaScript, no libraries, no network requests — static files under
`game/` that run offline. The source is split by job:

- `game/src/config.js` — stage geometry, fighter definitions, move tables
- `game/src/fighter.js` — the frame-based fighter state machine
- `game/src/match.js` — rounds, timer, KO, hit-stop, shake, sparks, shockwave
- `game/src/ai.js` — the CPU opponent
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/render.js` — stage, fighters, HUD, effects, menu, banners
- `game/src/main.js` — the loop and wiring

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`).

## License

MIT — see [LICENSE](LICENSE).
