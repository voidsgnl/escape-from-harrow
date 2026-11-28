# TRACK.md: Escape from Harrow, creature AI work

Progress log so work can resume in any new chat. **Update this file whenever a step finishes.**

## Goal

Add a hunting creature that reacts to sound, so the game becomes a real stealth-horror loop.
Everything else (more levels, art, saves) waits until this is playtested.

## Branch / PR

- Working branch: `creature-ai` (from `main`, which already includes the merged review fixes).
- PR: _not opened yet_ (update this line with the PR link once it exists).

## Design (decided)

**States:** `wander` -> `investigate` -> `chase` -> `search` -> back to `wander`.

| Thing | Rule |
| --- | --- |
| Hearing | Footsteps emit noise. Crouch radius 2 m, walk about 6 m, sprint about 11 m (`1.5 + 9.5 * speedRatio`). Through walls the radius is x0.65. |
| Sight | 14 m with flashlight on, 6 m with it off, x0.6 when crouched. About 140 degree cone, always notices within 1.8 m. Needs line of sight at eye height 1.3 m (props under 1.3 m don't block). |
| Speed | wander 1.4, investigate 2.2, chase 4.4, search 1.0 (player: walk 2.3, sprint 4.8 for about 4.5 s of stamina). |
| Lose player | No sight for 5 s, or it reaches the last known spot, then it searches for 5 s, then wanders. |
| Caught | Distance under 0.9 m: "It found you" overlay, Retry respawns the player and resets the creature. World progress (keycard, door) is kept. |
| Navigation | Hand-placed waypoints in `world.js` (`waypoints`), auto-linked when the straight segment is clear of colliders, Dijkstra over the graph. No navmesh needed yet. |
| Wander | 35% of picks head for the waypoint nearest the player (keeps pressure on), otherwise random. |
| Extra noise | Door opening calls `ctx.noise(...)` (radius 14), the "access denied" buzzer radius 4. |
| Feedback | Creature footsteps (`sound.thud`) fade with distance, a growl on chase start, red screen-edge "dread" overlay while chased. |
| Lights | The creature adds **no** three.js lights (changing the light count causes shader recompile hitches). Eyes are an unlit red `MeshBasicMaterial`. |
| Debug | Open the game with `?debug` in the URL to show creature state, distance and whether it sees you. |

## Checklist

- [x] Branch `creature-ai` created
- [x] TRACK.md created
- [x] `src/creature.js` (nav graph, state machine, rig, animation)
- [x] `src/world.js`: collider `top` height, `waypoints`, door noise
- [x] `src/sound.js`: `onNoise` hook, `growl()`, `thud()`
- [ ] `index.html`: `#dread`, `#dead` + `#retry`, `#dbg`
- [ ] `src/main.js`: create creature, noise wiring, caught/retry flow, dread overlay, debug text
- [ ] Open PR
- [ ] **Playtest** (not done by Claude, needs a human, see below)

### What `main.js` and `index.html` still need (if work stops here)

`main.js`:
1. `import { Creature } from './creature.js';` and `const creature = new Creature(scene, world, sound);` after `player` is created.
2. `sound.onNoise = (v, crouch) => creature.hear(player.pos, crouch ? 2 : 1.5 + 9.5 * v);`
3. Add `noise: (pos, r) => creature.hear(pos, r)` to the `ctx` object (world.js calls `ctx.noise?.()`).
4. In `frame()`: `if (locked && !dead) { player.update(...); creature.update(dt, player); if (creature.caught) die(); }`
5. `die()`: set `dead = true`, `document.exitPointerLock()`, show `#dead`. In the `pointerlockchange` handler hide `#start` when `locked || dead`.
6. `#retry` click: respawn player at (-4, 0, 3) (zero velocity, full stamina, flashlight on), `creature.reset()`, hide `#dead`, `dead = false`, `lockPointer()`.
7. Dread overlay: opacity follows `creature.state === 'chase' ? 1 - creature.dist / 14 : 0`, smoothed.
8. `?debug`: show `creature.state`, `creature.dist`, `creature.sees` in `#dbg`.

`index.html`: add `#dread` (red radial vignette, `pointer-events: none`, inside `#hud`), `#dbg` (small text, inside `#hud`, hidden by default), and a full-screen `#dead` overlay (hidden by default) with a heading and a `#retry` button styled like `#go`.

## Playtest checklist (do this before more features)

1. `npm install && npm run dev`, open the URL with `?debug`.
2. Walk normally: does it investigate within about 6 m? Sprint: within about 11 m? Crouch: only when very close?
3. Get seen, then run: can you escape by breaking line of sight, with flashlight off, or by outrunning it while stamina lasts?
4. Does it ever get stuck on a wall or prop? (watch the `?debug` state stay in one place)
5. Does Retry work every time (pointer lock comes back, creature far away)?
6. Is it scary or just annoying? Tune the numbers in `CFG` at the top of `src/creature.js`.

## Known risks (untested code, check these first)

- Waypoints were placed by hand and checked on paper only. If the creature walks into a wall, adjust the `waypoints` list in `world.js`.
- Nothing has been run. Any typo will show up as a console error on first load.
- Creature can get cornered by the 0.34 m planning radius vs 0.4 m body radius, so watch for jitter at doorways (the doorway gaps are 2.7 m wide, so this should be fine).

## Next after playtest

- Hiding spots (lockers/under desks) so chase can be escaped by hiding.
- First-person camera toggle test (third-person shows too much).
- Expand level: loops to run around, more rooms.
- PS1-style look, quality settings, FPS counter.

## Resume notes (for a new Claude session)

- Repo: `voidsgnl/escape-from-harrow`. Read this file, then `src/creature.js`.
- The GitHub token **cannot create files under `.github/workflows`** (missing `workflow` scope). Don't try.
- `push_files` failed in earlier sessions. Use `create_or_update_file` **one file at a time**, passing the current `sha` when updating.
- `create_branch` from a non-default branch failed once; creating from `main` worked.
- Network is off in the Claude sandbox, so nothing here has been run or built. Everything is untested until a human runs it.
- Conventions: Three.js ^0.170, Vite, plain JS modules, no framework. Player forward vector is `(-sin(face), -cos(face))`.

## Log

- 2026-11-28: Branch and TRACK.md created. Design decided (above).
- 2026-11-28: `creature.js`, `world.js` (waypoints/collider heights/door noise) and `sound.js` (hook, growl, thud) committed. Remaining: `index.html`, `main.js`, PR.
