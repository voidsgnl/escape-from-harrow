# TRACK.md: Escape from Harrow

Progress log so work can resume in any new chat. **Update this file whenever a step finishes.**

## Status

- Phases 1 to 4 are all in `main`.
- **Owner ran the game on 2026-12-01 and reported "all correct"** for the daylight look, the character model (faces forward, animates, no console errors) and the code loading without errors.
- Not yet explicitly confirmed by the owner: creature behaviour (Phase 2), the day/night safe room (Phase 3) and lamp fuel (Phase 4). See the playtest checklists.
- Next phase when ready: Phase 5 (the town outside).

## Vision

A place you can't leave. By day you scavenge; when the light fades something comes out of the dark and hunts you. Safety is a lit room, and the rules of what keeps it out are learned the hard way. Slow mystery, no full explanation. Mood reference: the TV series *FROM* (night is the danger, light protects, monsters imitate people).

**Core rules of the game world**

1. Night is dangerous, day is safe to explore.
2. A lit, steady-light room is safe. The creature cannot enter it, see into it, or hear you inside it. The light needs fuel.
3. The creature hunts by sound and sight (noise radii and sight ranges are in `src/creature.js`).
4. (Later) It imitates voices at the door, and may take a human form. Opening is the mistake.
5. (Later) The roads loop back; there is no leaving until the mystery is solved.

**Creative guardrails:** take the *ideas and mood* only. Use our own town (Harrow), our own characters, our own rule for what keeps creatures out. Do **not** use the series' name, characters, plot points, logo, music, or distinctive items (like its talismans).

## Phases

| # | Phase | Goal | Done when | Status |
| --- | --- | --- | --- | --- |
| 1 | Vertical slice | Third-person controller, flashlight, post-processing, procedural audio, note -> keycard -> door | Playable in browser | **Done** |
| 2 | Creature AI | A hunter that reacts to sound and sight, caught/retry flow, `?debug` readout | Playtested and tuned | Merged, creature behaviour **not yet confirmed** |
| 3 | Day/night + safe room | Day, dusk, night, dawn cycle. Creature only active at night. Waiting room is a safe zone. | A full day cycle plays; creature can't enter the safe room; Z skips the night | Merged, daylight look **confirmed**, safe-room behaviour **not yet confirmed** |
| 4 | Lamp fuel | Lamp needs fuel gathered by day, so you must plan for the night | Safe room goes dark if fuel runs out; fuel is found/used | Code complete, **not yet confirmed** |
| 5 | The town outside | Small outdoor street (streets, a few buildings) where roads loop back; more scavenge spots | Walk out the door, explore, return before dusk | Planned |
| 6 | Voices at the door | At night something outside the door speaks and knocks. Opening it is the mistake. Possible human-form disguise with learnable tells (use `character-b` or `c`). | A knock/voice event that can kill you if you open | Planned |
| 7 | Mystery and ending | Notes/clues that hint at why the town exists; a real way out (or a real ending) | A playable start-to-finish run | Planned |
| 8 | Look, sound, polish | PS1-style look or real models, spatial audio, hiding spots, first-person camera test, quality settings, FPS counter, menus | Ready to share (itch.io / Pages) | Planned |

Rule of thumb: **playtest after every phase** before starting the next. Keep each phase small enough to finish in a weekend.

## Day and night look (confirmed correct by the owner, 2026-12-01)

History: the first version of daylight did not look like daylight, because three.js divides light by pi and multiplies by the surface colour, and the walls/floors are dark grey. Fixed on 2026-11-30; the owner has now confirmed the result looks right.

In `applyDarkness(d)` in `src/main.js` (`d` = 0 day, 1 night):

| Thing | Day | Night |
| --- | --- | --- |
| Ambient light | colour `0xc8d4d0`, intensity 6.0 | colour `0x1a2a33`, intensity 0.9 |
| Sky light (`HemisphereLight`) | intensity 4.0 | 0 |
| Sun (`DirectionalLight`, no shadows) | intensity 6.0, warm `0xfff0d4` | 0 |
| Exposure | 1.7 | 1.15 |
| Bloom | strength 0.12, threshold 1.4 | strength 0.35, threshold 0.85 |
| Fog | colour `0xa9b8ba`, density 0.012 | colour `0x040608`, density 0.05 |
| Grade shader (`dark` uniform) | warm, slightly saturated, light vignette, little grain | cold, desaturated, heavy vignette, more grain |

All three scene lights always exist (never add or remove a light at runtime, only change intensity). The ceiling material in `src/world.js` is very dark (`0x1b2022`); lighten it if that ever bothers the owner.

## Phase 4 design (implemented)

All numbers are in the `LAMP` constant at the top of `src/world.js`.

| Thing | Rule |
| --- | --- |
| Fuel | Measured in seconds of light. Start 150, tank max 240. |
| Burn | The lamp burns whenever the phase is not `day` (dusk 40 + night 75 + dawn 15 = 130 s per cycle). Only burns while playing (not paused or dead). Burn is called from `frame()` in `src/main.js`. |
| Refuel | Fuel cans: one in the waiting room and three in the supply room. Pick up with E (`ctx.addCan()`), then press E at the tank under the lamp (`Refuel the lamp`) to add 60 s per can. Cans respawn at the start of every day (`world.respawnCans()` from the `day` phase handler in `main.js`). |
| Low fuel | Under 20 s: the lamp flickers erratically, the gauge turns red, a toast warns. |
| Empty | The lamp goes dark (its light and panel scale to 0), a toast and growl play, and the safe zone's `active` flag becomes false. `world.inSafe()` then returns false and the creature's blocker for that zone is switched off (`creature.syncZones()`), so it can walk in and hunt you there. |
| Z (wait for dawn) | Only works if the lamp has at least `dn.remaining` seconds of fuel. It spends that fuel and skips to dawn. Otherwise a toast says to refuel first. |
| HUD | `Lamp m:ss` plus a bar at the bottom left; `[fuel xN]` in the inventory at the bottom right. `?debug` shows lamp seconds and can count. |
| Death | Fuel and carried cans are kept when you retry. |

Balance guess: one day gives 4 cans = 240 s, a night costs about 130 s, so there is slack. Tighten (fewer cans, shorter tank) if it is too easy.

## Phase 3 design (implemented)

| Thing | Rule |
| --- | --- |
| Cycle | day 120 s, dusk 40 s, night 75 s, dawn 15 s (tunable at the top of `src/daynight.js`). Time only runs while playing (not paused, not dead). |
| Creature | Only active at **night**. It appears at the waypoint farthest from the player when night starts, and vanishes at dawn (`creature.activate()` / `deactivate()`). |
| Safe room | The waiting room (`safeZones` in `src/world.js`, checked with `world.inSafe(x, z)`). While its lamp has fuel the creature treats it as a solid block (can't path into it), can't see into it, ignores noises made inside it, and can't catch you inside. If it is chasing you when you step in, it gives up and searches. It lurks at the doorway. |
| Readable rule | The safe room's lamp does not flicker while fuelled (steady light = safe). Every other lamp still flickers. |
| Sleep | Press **Z** inside the safe room at night to skip to dawn. A prompt shows when available. |
| Dusk | Siren (three blips) and a toast warning to get back to the safe room. Clock turns red at dusk and night. |
| Visuals | See "Day and night look" above. |
| HUD | Clock at the top right: `Day N · Phase m:ss`. `?debug` also shows phase, whether you're safe, and creature state. |
| Death | "Try again" respawns you in the waiting room; the creature is moved far away but keeps its active/dormant state; the clock keeps its phase. |

## Player model (confirmed working by the owner, 2026-12-01)

- Characters kept: `character-a` (player, default), `character-b` (reserved for the creature's human disguise, Phase 6), `character-c` (spare), each with `Textures/texture-x.png`. CC0, recorded in `CREDITS.md`.
- `src/character.js`: `loadCharacter(url, { flip })` loads the GLB with `GLTFLoader`, rescales to 1.75 m, stands it on the floor, matches clips by name (`idle`, `walk`, `sprint|run`, `crouch`), crossfades, scales walk/run playback with speed. Logs the clip names as `[character] ... animations: [...]`.
- `src/player.js`: loads `character-a.glb` by default. `?char=b` picks another letter (only if the file exists), `?char=none` keeps the old box character, `?flip` turns the model around. The box character is shown until the model loads and stays if loading fails.
- Owner reports it all works. Still open (optional): attach the flashlight to the character's hand instead of the shoulder.

## Checklist

- [x] Review fixes merged (PR #1), creature AI merged (PR #2)
- [x] `package-lock.json` (owner), MIT `LICENSE`
- [x] Phases documented
- [x] Phase 3 code: `daynight.js`, safe zones, creature active flag, clock HUD
- [x] `public/models/` with characters, `CREDITS.md` (CC0 confirmed), trimmed to a, b, c
- [x] Character loader (`src/character.js`) and player integration, **confirmed working**
- [x] Phase 4 code: lamp fuel, tank, daily fuel cans, HUD gauge, creature reacts to a dead lamp, README
- [x] Daylight rework, **confirmed correct**
- [ ] Owner confirms creature behaviour, safe room and lamp fuel (checklists below)
- [ ] `.github/workflows/deploy.yml`: **blocked**, the token is refused under `.github/workflows` (needs the `workflow` scope, or the owner adds the file by hand). Content: Node 20, `cache: npm`, `npm ci`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`, permissions `contents: read`, `pages: write`, `id-token: write`.
- [ ] Start Phase 5

## Playtest checklist

Phase 2 (creature):
1. Open the URL with `?debug`. (The creature is dormant until night, so wait for night, or temporarily set `day`/`dusk` to a few seconds in `src/daynight.js`.)
2. Walk normally: does it investigate within about 6 m? Sprint: within about 11 m? Crouch: only when very close?
3. Get seen, then run: can you escape by breaking line of sight, flashlight off, or outrunning it while stamina lasts?
4. Does it ever get stuck on a wall or prop?
5. Does "Try again" work every time?

Phase 3 (day/night):
1. At night, can you stand in the waiting room safely while the creature lurks outside? Can it ever enter or catch you there?
2. If it chases you and you step into the waiting room, does it give up?
3. Does Z skip the night, and does the creature vanish at dawn?
4. Is the day long enough to fetch the keycard and get back? Is the night too boring or too short?

Phase 4 (lamp fuel):
1. Can you pick up cans (the glowing orange-brown boxes) and pour them into the tank under the lamp? Does the gauge go up?
2. Does the lamp flicker and the gauge turn red below 20 s, and go dark at 0?
3. With the lamp out and you inside, does the creature walk in and catch you?
4. Does Z refuse when fuel is short, and work when it isn't?
5. Do the cans come back on the next day?
6. Is fuel too easy or too tight? Adjust `LAMP` in `src/world.js`.

Write results under "Playtest notes".

## Playtest notes

- 2026-11-30 (owner): "the daylight is not actually daylight". Fixed.
- 2026-12-01 (owner): "all correct" after checking the daylight, the character model and the console. Creature, safe room and fuel were not itemised in that report.

## Known risks (untested code)

- Waypoints were placed by hand. If the creature walks into a wall or never reaches a room, adjust `waypoints` in `src/world.js`.
- The first night may feel empty if the creature spawns far away. Its `huntBias` makes it drift toward the door.
- The dusk siren uses `setTimeout`, so pausing during the siren can leave a late tone.
- Pointer lock after "Try again" depends on the browser accepting it right after exiting lock. There is a one-time retry, then the start menu comes back.
- Fuel cans: positions were chosen by hand. If one is unreachable or inside a prop, move it in the `fuelCans` list in `src/world.js`.
- If the lamp dies while the creature is already at the door and you are inside, it gets in immediately. That is intended, but may feel unfair; consider a short grace period.

## Resume notes (for a new Claude session)

- Repo: `voidsgnl/escape-from-harrow`. Read this file, then `src/creature.js`, `src/daynight.js`, `src/world.js`, `src/character.js`.
- Commit directly to `main` (owner's request).
- The GitHub token **cannot create files under `.github/workflows`**. Don't retry; ask the owner.
- `push_files` failed in earlier sessions. Use `create_or_update_file` **one file at a time**, passing the current `sha` when updating (read it with `get_file_contents`, a directory listing also shows shas).
- Claude cannot upload or delete binary files (models, audio) and cannot inspect them; the owner adds/removes them and reports what the console prints.
- Network is off in the Claude sandbox, so Claude cannot run or build anything; the owner runs the game and reports.
- Conventions: Three.js ^0.170, Vite, plain JS modules, no framework. Player forward vector is `(-sin(face), -cos(face))`. Never change the number of three.js lights at runtime (change intensity instead). Remember three.js light units: dark surfaces need large light intensities (several units) to look lit.

## Log

- 2026-11-28: Review fixes (PR #1) merged. Creature AI built, PR #2 opened.
- 2026-11-29: PR #2 merged. `package-lock.json` added by owner. MIT `LICENSE` added. Owner chose a *FROM*-like feel (night danger, light protects). Phases documented.
- 2026-11-29: Phase 3 built directly on `main`: `daynight.js`, safe zones, creature active flag, clock HUD, Z to wait for dawn, README updated.
- 2026-11-29: Owner added 18 character GLBs + Textures, confirmed CC0. Wrote `src/character.js` and wired it into `player.js` (`?char`, `?flip`, `?char=none`).
- 2026-11-30: Phase 4 built: lamp fuel, fuel tank and cans (respawn daily), HUD gauge, creature enters when the lamp is out, Z needs enough fuel. Daylight reworked after the owner said it did not look like daylight.
- 2026-12-01: Owner removed 15 unused characters (kept a, b, c). Owner ran the game and reported "all correct" (daylight, character, console).
