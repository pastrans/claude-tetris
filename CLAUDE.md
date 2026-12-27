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

Game logic is in `game.js`, local records in `records.js` and block palettes and drawing in `skins.js`. All are classic (non-module) scripts loaded at the end of `<body>`, `game.js` last. They share one global scope, so top-level names must not collide. `game.js` looks up DOM elements by id at load time and calls `showStartScreen()`; the game starts when the play button calls `init()`.

- **State** is a set of module-level `let` variables (`board`, `current`, `next`, `score`, `paused`, ...), all reset in `init()`, which also serves as the restart handler. New state must be reset there too. The exception is `startLevel`, a preference for the next game that `init()` copies into `baseLevel`.
- **Cell values are color indices.** `board` cells hold `0` (empty) or 1–7, and the non-zero numbers inside each `PIECES` matrix are that same index into the active skin's `colors`. `PIECES` and every palette in `SKINS` must stay aligned (index 0 is `null` in all of them), and `randomPiece()` hardcodes the count of 7.
- **Piece lifecycle:** gravity in `loop()`, `softDrop()` and `hardDrop()` all end in `lockPiece()`, which runs `merge()` → `clearLines()` → (if `current.power`) the power-up's `apply()` and a second `clearLines()` → `combo`/`maxCombo` update → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides, so game over can be triggered from inside a `loop()` frame as well as from a key handler.
- **Power-ups** live in the `POWER_UPS` registry (`color`, `icon`, `apply()`, which mutates `board`). To add one, add an entry; `nextPiece()` picks among them at random. `clearLines()` queues one in `pendingPowerUps` per `POWER_UP_EVERY` lines, and it shows up first in the next-piece preview. A special piece is a normal tetromino with `power` set to the registry key; its shape and `board` still hold only 1–7, so once locked its blocks look normal.
- **Rendering:** `loop()` redraws the whole board every frame via `draw()`, so moves only need to mutate state. The HUD and next-piece preview are not part of `draw()`: call `updateHUD()` after changing score, lines or level; `drawNext()` runs from `spawn()`.
- **Skins:** `drawBlock()` delegates each cell to the active entry of `SKINS` and draws the power-up icon itself. `setSkin()` sets `data-skin` on `<html>` and must keep working before `board`, `current` or `next` exist. A new skin needs an entry in `SKINS` (its button is generated) and its page variables at the end of `style.css`, for both themes unless it sets `forcesDark`. Wrap costly drawing in `cachedBlock()`, since the whole board is redrawn every frame.
- **Pause and game over** use separate overlays toggled through the `hidden` class (`#pause-menu` and `#overlay`), and both stop the game by cancelling `animId`. `#game-over-panel` inside `#overlay` is hidden by default and shown only from `endGame()`.
- **Input after a pause:** game keys are ignored while paused. `pressedKeys` holds the keys pressed since play resumed, so auto-repeat from a key pressed during the pause is ignored until it is released.
- **Start screen:** `showStartScreen()` sets `gameOver = true` with no game running, so `current` and `next` are undefined. Code that runs outside a game must check `gameOver` first.
- **Records:** stored in `localStorage` under `tetris-records` (`{ top, bestCombo, maxLines }`) and always read through `loadRecords()`, which validates them. `endGame()` calls `showGameOverRecords()`; `init()` calls `closeRecords()`, which saves a qualifying score that is still pending. Render player names with `textContent` only.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating the `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- Level is `baseLevel + floor(lines / 10)`. Drop speed comes from `dropIntervalFor(level)`, used in `init()` and `clearLines()`.
- The controls are listed in the `keydown` handler, the panel and the pause menu in `index.html`, and the README table.
