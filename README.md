# saltwind-archipelago

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/kun1051252897/saltwind-archipelago/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/kun1051252897/saltwind-archipelago/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Saltwind Archipelago — The Lantern Tide**

A complete open-world game in the browser. Walk and sail a nine-island
archipelago — Brinehaven Port, the Gullspire Lighthouse, Cinder Cay Market,
the Mistral Windmill Shrine, the Tideglass Temple and the Coralwatch
Festival Green — following a seven-step main quest to relight the Great
Lantern before the tide turns.

Everything is drawn and synthesised in code: canvas vector art for the
islands, towns, landmarks, characters and skiff, WebAudio for the harbour
music, waves, bells and chimes. There are no image files, no fonts to load
and no network requests; the whole game is a static page that plays offline.

## How to play

Open `game/index.html` in a browser, or serve the folder with any static
file server (for example `python3 -m http.server` inside `game/`) and visit
the page it prints. You start ashore in Brinehaven Port with your first task
already on screen — no menu in the way.

| Key | Action |
| --- | --- |
| WASD / Arrows | Walk, or sail the skiff |
| Mouse hold / click | Set a marker and steer toward it |
| Mouse wheel | Zoom the camera |
| Shift | Sprint ashore, catch a gust at sea |
| Space | Dash (uses stamina) |
| E | Talk, board, land ashore, ring, light |
| M | Full chart of the archipelago |
| H | Help |
| P / Esc | Pause |
| N | Mute |
| R | Restart the story |

## The world

- **Nine islands, six landmarks**, each with its own keeper to talk to:
  Mira the Harbor Keeper, Odo of the Ember Stalls, Sef of the Tideglass
  Temple, Juno the Lighthouse Keeper and more.
- **A seven-step main quest**: gather storm-glass shards, earn a swift-sail
  at the market, ring the wind chimes and the Tide Bell, collect four star
  embers, then light the Great Lantern — with a gold route, beacon and
  chart star guiding every leg, on foot and by sail.
- **Navigation**: corner minimap, full M-key chart with sea routes and
  landmark names, edge-of-screen task arrow, dotted routes on the water.
- **Systems**: hearts and stamina, reef and jellyfish hazards at sea,
  pinching beach crabs, 30 golden shells to find, heart springs, dash and
  sail upgrades earned from quests, a day-night cycle with lit lamps and a
  rotating lighthouse beam, and a washed-ashore defeat that costs shells
  instead of the story.
- **Victory and free roam**: light the lantern for fireworks, your time and
  shell count, then keep sailing the lit archipelago.

Deterministic screenshot scenes are available via `?shot=cover`,
`?shot=sail`, `?shot=map` and `?shot=temple`.

## Project layout

- `game/index.html` — page shell.
- `game/styles.css` — canvas scaling and page backdrop.
- `game/src/config.js` — constants, palette, seeded RNG, daylight curve.
- `game/src/world.js` — islands, landmarks, docks, NPCs, terrain queries.
- `game/src/quests.js` — the seven-step Lantern Tide quest chain.
- `game/src/audio.js` — WebAudio music, waves and effects.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/render.js` — sea, islands, towns, landmarks, characters, light.
- `game/src/hud.js` — quest card, minimap and chart, dialogue, overlays.
- `game/src/main.js` — game state, movement, sailing, quests, bootstrap.
- `screenshots/` — cover, sailing, chart and temple captures.
- `main.ts` — hand-in program; writes `game/`, `screenshots/` and
  `dossier.json` to the output directory.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
