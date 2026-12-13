# Thornbanner Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pamahorl99/makefun-best-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pamahorl99/makefun-best-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entered in [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on make.fun.

A complete, original turn-based tactics game that plays offline in a desktop browser from its own static files — no build step, no network requests, no libraries.

Five heroes (knight, cavalier, archer, ember mage, cleric) fight across a 3-chapter campaign plus a randomized skirmish mode, on a 12×9 grid where terrain is the sixth hero: pinewood grants cover, highlands sharpen ranged shots, shrines heal, and rivers force you through the bridge.

## Features

- **Readable tactics**: blue move tiles with path preview, red strike range, enemy threat-range toggle, and a turn-order strip with HP bars.
- **Damage forecast**: hover any foe to see damage, hit %, crit %, doubling, the counterattack — and *why* (terrain cover, highland bonus, guarding), so a miss never feels unexplained.
- **Abilities that combine**: Shield Wall taunt, Thorn Charge, Arrow Volley and Ember Nova 3×3 blasts, and Mend healing.
- **Enemy AI** that scores every move + attack: it secures kills, finishes the wounded, hunts your back line, respects taunts, and avoids suicidal counterattacks.
- **Polish**: animated movement, projectiles, blast and heal effects, floating damage numbers, battle log, synthesized WebAudio effects and ambient music (mutable), full keyboard play (arrows, Enter, Tab, E, T, Esc).

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

Screenshot presets (real staged game states): `?shot=cover`, `?shot=title`, `?shot=nova`, `?shot=victory`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page and war-table theme
- `game/src/config.js` — classes, terrain, abilities, campaign maps
- `game/src/state.js` — battle state, pathfinding, ranges, combat forecasts
- `game/src/ai.js` — enemy planning and threat tiles
- `game/src/render.js` — canvas terrain, unit silhouettes, overlays, effects
- `game/src/audio.js` — synthesized sound and ambient music
- `game/src/main.js` — input, turn flow, abilities, screens

MIT licensed (see `LICENSE`).
