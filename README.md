# Electro Block — Phase 1 web prototype

A playable web prototype of **Electro Block**, a competitive 7×7 block puzzle game. It is built to show
the gameplay, look and feel before the Unity build.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN, so you can open it on a phone)
npm run build      # static build in dist/ (relative paths, can be hosted anywhere)
npm run preview    # serve the build
```

## What's in it

- **7×7 board with drag-and-drop**: mouse and touch. On touch the piece lifts above your finger, and the drop preview
  snaps to the grid. Rows or columns that are about to clear light up in the piece's color.
- **Classic Mode** (offline): endless play with score, best score (saved locally), lines and combo.
- **Hybrid Battle Mode**: you and the VOLT-X bot each play your own board at the same time. Clearing lines damages the
  opponent (100 HP each, 2:00 match). The bot is paced like a human and has Easy, Normal and Hard levels.
- **Automatic combo effects**, triggered without buttons:
  - x2 **Static**: drops 2 junk blocks on the opponent's board
  - x3 **Scramble**: swaps one of the opponent's pieces for an awkward one
  - x4+ **Overload**: drops a junk row, adds bonus damage and a lightning storm
- **Short Circuit**: a side with no legal move takes damage, part of its board explodes, and play continues.
- **Blue and red side lightning** that flares up with combos and attacks, **electric shock** on every clear,
  sparks, screen shake, haptics on Android, and sound effects generated in code.

## Code map

| Folder | Contents |
| --- | --- |
| `src/game/` | Pure TypeScript game logic with no React or DOM: board rules, pieces, scoring, battle rules, bot AI and the two game engines. Ports almost line for line to C#. |
| `src/fx/` | Canvas effects engine (lightning and particles) and sound effects generated in code, both driven by game events. |
| `src/components/`, `src/hooks/` | React UI: board, tray, drag-and-drop, HUD, menus. |

Balance numbers (damage, HP, match time, combo thresholds) live in `src/game/battle.ts`.
