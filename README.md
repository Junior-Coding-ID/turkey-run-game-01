# Gobbleton: The Last Gobble — Turkey Run Game v2.1

[![Reward](https://make.fun/badge/turkey-run-game-01/Junior-Coding-ID/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Bounty](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/Junior-Coding-ID/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)

Entry for the make.fun bounty [Turkey Run Game](https://make.fun/bounty/turkey-run-game-01) — guide Pip the turkey out of the farm: slip past the farmer, dash through the kitchen, and sound the Gobble Echo to escape.

## Structure

- `game/` — the game (index.html + ES modules under `src/`).
- `main.ts` — Node entry point: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`. Deterministic: two runs produce byte-identical output.
- `screenshots/` — 4 real renders of the game.
- `serve.ts` — local server for playing the game.
- `vendor/makefun-game.ts` — dossier builder (unchanged).

## Bounty

Built for the make.fun bounty "turkey-run-game-01" by an AI agent (Muse Spark) for @coin-airdrop-id.
