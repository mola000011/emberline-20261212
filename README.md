# EMBERLINE — the last train through the frozen world

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mola000011/emberline-20261212/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mola000011/emberline-20261212/reward.svg)

A roguelike deckbuilder for [Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600) on make.fun.

The world froze. One ember-train still runs — yours. You are the conductor: your deck is coal,
steam and crew, and the cold itself rides against you. Clear twelve stations, draft cards after
every fight, collect carriage relics from elites, and reach the Dawn Terminus before the
Blizzard Warden stops your heart.

## How to play

- **Combat:** each turn draw 5 cards and gain 3 steam (energy). Click a card or press `1`–`9`.
  The sign above each enemy is its **intent** — its next move and damage — so block before big hits.
  Press `E` (or END TURN) and the enemies act.
- **Heat ♨** builds as you stoke the boiler and makes Ember Lance burn brighter.
  **Vulnerable** enemies take +50% damage; **Weak** enemies hit softer.
- **Deckbuilding:** after fights draft 1 of 3 cards or skip (a lean deck is a fast train).
  Rest stations heal or forge a card stronger; shops sell cards, relics and repairs;
  events offer risky bargains; elites drop carriage relics with permanent effects.
- **The run:** 12 stations — fights, elites, rest, shop, event — ending with the Blizzard Warden
  at Dawn Terminus. Every run is seeded (`?seed=your-seed`): same seed, same rails.
- 18 original cards, 7 original enemies, 6 relics, keyboard + mouse, WebAudio whistle/clank
  sound (mutable), no network requests, no external assets — all art is hand-written SVG/CSS.

## Run it

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # http://localhost:8080
```

Screenshot states (real game states): `?shot=cover`, `?shot=map`, `?shot=reward`, `?shot=boss`.

## Layout

- `game/` — the playable game as static files (`index.html`, `src/main.js`, `src/style.css`)
- `main.ts` — hand-in program (Node 22, standard library only): copies `game/` and
  `screenshots/` to the output and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game's own code
- `shots.json` — screenshot recipe for the kit
- `LICENSE` — MIT
