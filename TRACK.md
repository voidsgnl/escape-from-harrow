# TRACK.md: Escape from Harrow, creature AI work

Progress log so work can resume in any new chat. **Update this file whenever a step finishes.**

## Status: creature merged into `main`, still UNTESTED. Waiting for a human playtest.

## Goal

Add a hunting creature that reacts to sound, so the game becomes a real stealth-horror loop.
Everything else (more levels, art, saves) waits until this is playtested.

## Workflow

- **Work directly on `main`** (owner's request, 2026-11-29). No more feature branches unless asked.
- PR #1 (review fixes) and PR #2 (creature AI + this file) are both merged.
- `package-lock.json` was added by the owner. `LICENSE` (MIT, copyright KAKUNGA MIKE 2026) was added by Claude at the owner's request, and `package.json` declares it.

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

- [x] Review fixes merged (PR #1)
- [x] Creature AI merged (PR #2): `creature.js`, `world.js`, `sound.js`, `index.html`, `main.js`
- [x] `package-lock.json` added (by owner)
- [x] `LICENSE` (MIT) added, `license` field in `package.json`
- [ ] `.github/workflows/deploy.yml`: **blocked**, the token is refused when writing under `.github/workflows` (needs the `workflow` scope, or the owner adds the file by hand). Ready-to-use content: Node 20, `cache: npm`, `npm ci`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`, permissions `contents: read`, `pages: write`, `id-token: write`.
- [ ] **Playtest** (needs a human, see below)
- [ ] Fix whatever the playtest finds

## Playtest checklist (do this before more features)

1. `npm install && npm run dev`, open the URL with `?debug`. Check the browser console for errors first.
2. Walk normally: does it investigate within about 6 m? Sprint: within about 11 m? Crouch: only when very close?
3. Get seen, then run: can you escape by breaking line of sight, with flashlight off, or by outrunning it while stamina lasts?
4. Does it ever get stuck on a wall or prop? (watch the `?debug` state stay in one place)
5. Does "Try again" work every time (pointer lock comes back, creature starts far away)?
6. Does the door-opening noise pull it toward the exit?
7. Is it scary or just annoying? Tune the numbers in `CFG` at the top of `src/creature.js`.

Write results below under "Playtest notes".

## Playtest notes

_(empty, add findings here)_

## Known risks (untested code, check these first)

- Nothing has been run or built. Any typo will show up as a console error on first load.
- Waypoints were placed by hand and checked on paper only. If the creature walks into a wall or never reaches a room, adjust the `waypoints` list in `world.js`.
- The creature starts at the waypoint farthest from the player spawn (in the supply room), so it may be right next to the keycard. Move the spawn if that's too harsh.
- Darkness only shortens its sight range (6 m), it doesn't make you invisible.
- Pointer lock after "Try again" depends on the browser accepting it right after exiting lock. There is a one-time retry, then the start menu comes back.

## Next after playtest

- Hiding spots (lockers/under desks) so a chase can be escaped by hiding.
- First-person camera toggle test (third-person shows too much).
- Expand level: loops to run around, more rooms.
- PS1-style look, quality settings, FPS counter.

## Resume notes (for a new Claude session)

- Repo: `voidsgnl/escape-from-harrow`. Read this file, then `src/creature.js`.
- Commit directly to `main`.
- The GitHub token **cannot create files under `.github/workflows`** (missing `workflow` scope). Don't retry; ask the owner.
- `push_files` failed in earlier sessions. Use `create_or_update_file` **one file at a time**, passing the current `sha` when updating.
- Network is off in the Claude sandbox, so nothing here has been run or built. Everything is untested until a human runs it.
- Conventions: Three.js ^0.170, Vite, plain JS modules, no framework. Player forward vector is `(-sin(face), -cos(face))`.

## Log

- 2026-11-28: Review fixes (PR #1) merged. Creature AI built on branch `creature-ai`, PR #2 opened.
- 2026-11-29: PR #2 merged. Owner added `package-lock.json` and asked to work directly on `main`. Deploy workflow write refused again (token scope).
- 2026-11-29: MIT `LICENSE` added and declared in `package.json`.
