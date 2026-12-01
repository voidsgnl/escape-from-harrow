# TRACK.md: Escape from Harrow

Progress log so work can resume in any new chat. **Update this file whenever a step finishes.**

## Status

- Phases 1 to 4 are in `main`; Phase 5's first outdoor street slice is now in `main` and awaits playtesting.
- **Owner ran the game on 2026-12-01.** Confirmed correct: daylight look, character model, no console errors. Confirmed working: the creature appears at night and reacts to footsteps, the flashlight, being close, and direct line of sight even with no light and no noise.
- Owner's complaint: once the creature chases you there is no way to escape. **Tuned on 2026-12-01** (see "Creature tuning"); needs a retest.
- Not yet explicitly confirmed: the safe room keeping the creature out, and lamp fuel.
- Phase 5: first outdoor street slice is in `main` and **playtest confirmed working by owner (2026-12-01)**.
- Phase 6: night-time knock/voice event is in `main` and **playtest confirmed working by owner (2026-12-01)**.
- Phase 7: first mystery-and-ending slice is now in `main`; three readable clues lead to an emergency radio and a short ending sequence. Awaiting playtest.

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
| 2 | Creature AI | A hunter that reacts to sound and sight, caught/retry flow, `?debug` readout | Playtested and tuned | Detection **confirmed**; chase balance retuned, **needs retest** |
| 3 | Day/night + safe room | Day, dusk, night, dawn cycle. Creature only active at night. Waiting room is a safe zone. | A full day cycle plays; creature can't enter the safe room; Z skips the night | Merged, daylight look **confirmed**, safe-room behaviour **not yet confirmed** |
| 4 | Lamp fuel | Lamp needs fuel gathered by day, so you must plan for the night | Safe room goes dark if fuel runs out; fuel is found/used | Code complete, **not yet confirmed** |
| 5 | The town outside | Small outdoor street (streets, a few buildings) where roads loop back; more scavenge spots | Walk out the door, explore, return before dusk | **First slice playtested and confirmed** |
| 6 | Voices at the door | At night something outside the door speaks and knocks. Opening it is the mistake. Possible human-form disguise with learnable tells (use `character-b` or `c`). | A knock/voice event that can kill you if you open | **First event playtested and confirmed** |
| 7 | Mystery and ending | Notes/clues that hint at why the town exists; a real way out (or a real ending) | A playable start-to-finish run | **First clue-to-ending slice implemented; needs playtest** |
| 8 | Look, sound, polish | PS1-style look or real models, spatial audio, hiding spots, first-person camera test, quality settings, FPS counter, menus | Ready to share (itch.io / Pages) | Planned |

Rule of thumb: **playtest after every phase** before starting the next. Keep each phase small enough to finish in a weekend.

## Phase 5: The town outside (first slice, 2026-12-01)

Added the first outdoor area beyond the hospital exit:

- Open-air asphalt street with faded centre markings and raised pavements.
- A central boarded-up shop creates a road loop, with two additional derelict building shells.
- Low perimeter walls/fences keep the player inside the playable town; the hospital doorway is the entrance.
- Debris props create cover and break long sight lines.
- Creature waypoints continue from the hospital exit and run around both sides of the central building.
- Two daily fuel pickups are now outdoors, on the north and south pavements; the existing four world pickup positions remain four.
- Outdoor ground has no ceiling, and the existing day/night lighting and fog apply to it.

Playtest required: unlock the hospital exit, walk outside, follow the road around the shop and back, check collision at fences/buildings, collect both outdoor cans, and test whether the creature can navigate the loop at night. This is the first street slice, not the finished town.

## Phase 7: Mystery and ending (first slice, 2026-12-01)

Added a three-clue mystery trail and a first ending:

- Read the reception note to learn the survival rules (clue 1).
- Find the maintenance report in the supply room: it reveals that the road loops and the hospital light affects the creature (clue 2).
- Find the handwritten message outside the boarded shop: it identifies the emergency frequency and radio location (clue 3).
- Use the emergency radio at the eastern road barrier. It refuses to work until all three clues have been read.
- A short ending overlay closes the chapter and allows a clean restart. This is the first ending, not yet the full narrative finale.

Playtest required: read all three notes, verify each can only be collected once, try the radio before and after finding all clues, and confirm the ending/restart work. Also confirm the third note and radio are reachable without getting stuck against the perimeter.

## Phase 6: Voices at the door (first slice, 2026-12-01)

Added the first night-time visitor event at the waiting-room entrance:

- During night, if the player remains inside the fuelled waiting room, a single event triggers after a randomized 20–34 seconds.
- Three procedural hollow knocks play, followed by a deliberately indistinct, human-like synthesized voice and subtitle: "I know you are in there. Please, open up."
- The entrance door swings shut and becomes interactable once closed.
- Pressing E to open it is the mistake: the waiting-room safe zone is breached immediately, and the creature can enter and hunt the player.
- Leaving the door closed preserves the safe zone while the lamp has fuel.
- At dawn, the creature leaves and the entrance resets to its normally open state. Retry also resets the door.

Playtest required: reach night inside the lit waiting room, wait for the knock, confirm the door closes and the voice/knocks play, then test both choices. Keeping it shut should remain safe; opening it should let the creature cross the threshold and attack. Also test that the event does not trigger during day/dusk or after the lamp runs out. This is procedural audio, not recorded dialogue; the subtitle carries the actual line.

## Environmental scavenging (2026-12-01)

Added the first searchable storage container in the supply room:

- A wooden supply cabinet with an open-front cavity and an open-top sliding tray (not a solid box).
- Press E to open or close the drawer. The fuel can appears inside when fully open and can be collected with a separate E interaction.
- Opening and closing makes a scraping sound and sends a short-range noise event to the creature.
- The drawer and its collision bounds move together.
- The drawer resets closed and its fuel can returns at the start of each new day, using the existing daily respawn hook.

Owner should test opening, closing, collecting the can, and confirming the inventory count increases. Build/test still required.

## Creature tuning (2026-12-01)

Feedback: detection works (footsteps, flashlight, close range, line of sight in the dark), but once it chases you there is no way to escape.

Why: the creature ran at 4.4 and the player sprints at 4.8 with only about 4.5 s of stamina. After that the player walks at 2.3, so it always caught up, and it started running the instant it saw you.

Changes:

| Setting | Before | Now | Where |
| --- | --- | --- | --- |
| Chase speed (it can see you) | 4.4 | 4.0 | `CFG.speed.chase` in `src/creature.js` |
| Chase speed (following your trail, no sight) | 4.4 | 3.0 | `CFG.speed.chaseBlind` |
| Reaction pause when it first spots you | none | 0.7 s freeze + roar (skipped if you are within 2.5 m) | `CFG.reactTime` |
| Catch distance | 0.9 | 0.85 | `CFG.catchDist` |
| Sprint stamina drain | 0.22/s (about 4.5 s) | 0.14/s (about 7 s) | `STAMINA_DRAIN` in `src/player.js` |
| Stamina regen | 0.15/s | 0.15/s (unchanged) | `STAMINA_REGEN` |

What escaping should look like now: a sprint (4.8) beats its chase speed (4.0) and lasts about 7 s, so with the 0.7 s head start you can open roughly 8 to 9 m of gap. That is enough to reach a corner, break line of sight and make it fall back to its slower trail-following speed, or to run into the lit waiting room (it gives up at the threshold). If you run out of stamina or get cornered it still catches you. Walking away is still hopeless (2.3 vs 4.0), which is intended.

If it is still too hard or now too easy, adjust these numbers first. Ideas if more help is needed: hiding spots (Phase 8), shorter `loseTime`, a flashlight flick that stuns it for a moment.

## Day and night look (confirmed correct by the owner, 2026-12-01)

History: the first version of daylight did not look like daylight, because three.js divides light by pi and multiplies by the surface colour, and the walls/floors are dark grey. Fixed on 2026-11-30; the owner has confirmed the result looks right.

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

All three scene lights always exist (never add or remove a light at runtime, only change intensity). The ceiling in `src/world.js` now uses a repeating, lightly weathered panel texture with a brighter neutral material so it reads as a physical ceiling in daylight and under lamps.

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
- [x] Creature detection **confirmed working** by the owner
- [x] Chase made escapable (speeds, head start, stamina), **needs retest**
- [ ] Owner retests the chase: can you get away by sprinting and breaking line of sight, or reaching the lit room?
- [ ] Owner confirms the safe room and lamp fuel (checklists below)
- [ ] `.github/workflows/deploy.yml`: **blocked**, the token is refused under `.github/workflows` (needs the `workflow` scope, or the owner adds the file by hand). Content: Node 20, `cache: npm`, `npm ci`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`, permissions `contents: read`, `pages: write`, `id-token: write`.
- [x] Playtest Phase 5 outdoor street slice — owner confirmed all good (2026-12-01)
- [x] Playtest Phase 6 knock/voice event and door breach — owner confirmed all good (2026-12-01)
- [ ] Playtest Phase 7 clue trail, radio gate and ending

## Playtest checklist

Phase 2 (creature), retest after tuning:
1. Open the URL with `?debug`. (The creature is dormant until night, so wait for night, or temporarily set `day`/`dusk` to a few seconds in `src/daynight.js`.)
2. Get spotted from far away and sprint straight away. Do you gain distance? Does it pause for a moment when it first sees you?
3. Break line of sight around a corner. Does it slow down and lose you after a few seconds?
4. Run to the lit waiting room. Does it give up at the threshold?
5. Let your stamina run out. Does it catch you? (It should.)
6. Does it ever get stuck on a wall or prop? Does "Try again" work every time?

Phase 3 (day/night):
1. At night, can you stand in the waiting room safely while the creature lurks outside? Can it ever enter or catch you there?
2. Does Z skip the night, and does the creature vanish at dawn?
3. Is the day long enough to fetch the keycard and get back? Is the night too boring or too short?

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
- 2026-12-01 (owner): "all correct" after checking the daylight, the character model and the console.
- 2026-12-01 (owner): the creature appears at night and responds to the flashlight and footsteps, to you being close even without noise, and to a direct line of sight even with no flashlight and no noise. When it runs after you there is no way to escape; it reaches you at a faster speed. Retuned (see "Creature tuning").
- 2026-12-01 (owner): Phase 5 town street and Phase 6 voices-at-the-door event both confirmed working ("all good").

## Known risks (untested code)

- Waypoints were placed by hand. If the creature walks into a wall or never reaches a room, adjust `waypoints` in `src/world.js`.
- The first night may feel empty if the creature spawns far away. Its `huntBias` makes it drift toward the door.
- The dusk siren uses `setTimeout`, so pausing during the siren can leave a late tone.
- Pointer lock after "Try again" depends on the browser accepting it right after exiting lock. There is a one-time retry, then the start menu comes back.
- Fuel cans: positions were chosen by hand. If one is unreachable or inside a prop, move it in the `fuelCans` list in `src/world.js`.
- If the lamp dies while the creature is already at the door and you are inside, it gets in immediately. That is intended, but may feel unfair; consider a short grace period.
- The chase numbers are reasoned, not tested. The corridors are long and straight (12 m), so line of sight is hard to break; the supply room props and the doorways are the main places to do it.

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
- 2026-12-01: Owner confirmed creature detection works but said the chase is inescapable. Tuned: chase 4.0, trail speed 3.0, 0.7 s reaction pause, catch 0.85, sprint stamina about 7 s. Awaiting retest.
- 2026-12-01: Owner playtested Phase 5 (town street) and Phase 6 (voices at the door); both confirmed working.
- 2026-12-01: Added Phase 7 first slice: three clues, an emergency radio gated behind all clues, and a short ending/restart overlay.
