# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A 2D top-down car racing game (Gujarat Grand Prix) implemented in vanilla HTML5/CSS/JavaScript with the Canvas API, per the spec in `instructions.txt`. No build step, framework, or package manager — plain `<script>` tags sharing global scope.

## Setup & commands

No build/test/lint tooling exists. Run it by opening `index.html` directly in a browser, or serve the directory with any static file server (e.g. `python -m http.server`) — both work since there are no ES modules or fetch calls requiring a server.

## Architecture

Script load order in `index.html` matters — each file attaches plain globals (classes/consts), no modules/bundler:

1. **`js/track.js`** — `TRACK_DEFS` (raw polygon points per track: Ahmedabad, Rajkot, Surat). `buildTrack(def)` resamples the raw points into an 80-point evenly-spaced `centerline` via `resamplePolyline`, then derives evenly-spaced `checkpoints` from it. `distanceToCenterline(track, x, y)` / `pointSegmentDistance` do point-to-polyline distance for off-track detection.
2. **`js/car.js`** — `CAR_TYPES` (stats: maxSpeed, accel, brakeDecel, turnRate for sports/suv/classic/electric). `Car` holds position/heading/speed/lap state; `update(dt, input, track)` applies arcade physics (accelerate/brake/friction, speed-scaled turning, reduced top speed + extra friction when `distanceToCenterline` exceeds `track.roadWidth/2`). Lap counting is checkpoint-sequence based: `_updateLap` advances `nextCheckpoint` in order and only increments `lap` when the car reaches checkpoint 0 again *after* having just passed the last checkpoint (tracked via `_justWrapped`) — this avoids counting a lap early. `draw(ctx)` renders the car as a rotated rectangle.
3. **`js/input.js`** — `Input` class tracks held keys via a `Set`; arrow keys and WASD both work.
4. **`js/audio.js`** — `SoundEngine` synthesizes all sound with the Web Audio API (oscillators + a noise buffer for braking) since no audio asset files exist in the project. Engine pitch/volume track `updateEngine(speedRatio)` each frame; countdown beeps, brake noise, and a finish jingle are one-shot.
5. **`js/main.js`** — state machine (`menu` → `carSelect` → `trackSelect` → `countdown` → `playing` → `end`) driving which `.screen` HTML overlay is visible (see `showScreen`); owns the `requestAnimationFrame` loop (`update`/`render`), race timing, and per-track best-time persistence in `localStorage` (`racing_best_<trackId>`). Car and track select screens are populated dynamically from `CAR_TYPES`/`TRACK_DEFS` rather than hardcoded in HTML, so adding a new car or track only requires editing those two data structures.

`index.html` / `style.css` — a single fixed-size (900×600) `#game-container` with the `<canvas>` as the game surface and absolutely-positioned HTML `.screen` divs as menu overlays (not canvas-drawn UI). The HUD is a separate always-positioned bar toggled via the `hidden` class alongside screens.

## Notes for future changes

- Adding a car: add an entry to `CAR_TYPES` in `js/car.js` — the select screen picks it up automatically.
- Adding a track: add an entry to `TRACK_DEFS` in `js/track.js` (raw closed-loop polygon points + `roadWidth` + `numCheckpoints`) — `buildTrack` handles resampling/checkpoints, and the select screen picks it up automatically.
- Off-track collision is a soft penalty (speed cap + extra friction), not a hard wall — intentional arcade-style design, not a bug.
- `instructions.txt` is the original design brief; treat it as background/scope reference rather than a literal file manifest (e.g. it mentions sprite/audio assets that were deliberately replaced with procedural canvas drawing and synthesized audio since no asset files exist in the project).
