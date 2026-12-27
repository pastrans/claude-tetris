# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Classic Tetris in vanilla JavaScript with Canvas 2D. It has no dependencies, `package.json`, build step, linter or tests. The README and UI text are in Spanish (the panel labels such as `SCORE` and `NEXT` are in English).

## Running

Open `index.html` directly (`start index.html` on Windows), or serve the folder with any static server:

```bash
npx serve .
python -m http.server 8000
```

Changes are verified by playing in the browser.

## Architecture

All logic is in `game.js`, a classic (non-module) script loaded at the end of `<body>`. It looks up DOM elements by id at load time and calls `init()` immediately.

- **State** is a set of module-level `let` variables (`board`, `current`, `next`, `score`, `paused`, ...), all reset in `init()`, which also serves as the restart handler. New state must be reset there too. The exception is `startLevel`, a preference for the next game that `init()` copies into `baseLevel`.
- **Cell values are color indices.** `board` cells hold `0` (empty) or 1–7, and the non-zero numbers inside each `PIECES` matrix are that same index into `COLORS`. `PIECES` and `COLORS` must stay aligned (index 0 is `null` in both), and `randomPiece()` hardcodes the count of 7.
- **Piece lifecycle:** gravity in `loop()`, `softDrop()` and `hardDrop()` all end in `lockPiece()`, which runs `merge()` → `clearLines()` → (if `current.power`) the power-up's `apply()` and a second `clearLines()` → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides, so game over can be triggered from inside a `loop()` frame as well as from a key handler.
- **Power-ups** live in the `POWER_UPS` registry (`color`, `icon`, `apply()`, which mutates `board`). To add one, add an entry; `nextPiece()` picks among them at random. `clearLines()` queues one in `pendingPowerUps` per `POWER_UP_EVERY` lines, and it shows up first in the next-piece preview. A special piece is a normal tetromino with `power` set to the registry key; its shape and `board` still hold only 1–7, so once locked its blocks look normal.
- **Rendering:** `loop()` redraws the whole board every frame via `draw()`, so moves only need to mutate state. The HUD and next-piece preview are not part of `draw()`: call `updateHUD()` after changing score, lines or level; `drawNext()` runs from `spawn()`.
- **Pause and game over** use separate overlays toggled through the `hidden` class (`#pause-menu` and `#overlay`), and both stop the game by cancelling `animId`.
- **Input after a pause:** game keys are ignored while paused. `pressedKeys` holds the keys pressed since play resumed, so auto-repeat from a key pressed during the pause is ignored until it is released.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating the `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- Level is `baseLevel + floor(lines / 10)`. Drop speed comes from `dropIntervalFor(level)`, used in `init()` and `clearLines()`.
- The controls are listed in the `keydown` handler, the panel and the pause menu in `index.html`, and the README table.
