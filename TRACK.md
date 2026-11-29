# TRACK.md: Escape from Harrow

Progress log so work can resume in any new chat. **Update this file whenever a step finishes.**

## Status

- Phases 1 to 3 are all in `main`. Phases 2 and 3 are code complete but **untested** (nobody has run them yet).
- **Next step for a human: playtest** (checklists below). Next phase after that: Phase 4 (lamp fuel).
- **Side task, waiting on the owner:** a better-looking player character (see "Player model upgrade").

## Vision

A place you can't leave. By day you scavenge; when the light fades something comes out of the dark and hunts you. Safety is a lit room, and the rules of what keeps it out are learned the hard way. Slow mystery, no full explanation. Mood reference: the TV series *FROM* (night is the danger, light protects, monsters imitate people).

**Core rules of the game world**

1. Night is dangerous, day is safe to explore.
2. A lit, steady-light room is safe. The creature cannot enter it, see into it, or hear you inside it.
3. The creature hunts by sound and sight (noise radii and sight ranges are in `src/creature.js`).
4. (Later) It imitates voices at the door, and may take a human form. Opening is the mistake.
5. (Later) The roads loop back; there is no leaving until the mystery is solved.

**Creative guardrails:** take the *ideas and mood* only. Use our own town (Harrow), our own characters, our own rule for what keeps creatures out. Do **not** use the series' name, characters, plot points, logo, music, or distinctive items (like its talismans).

## Phases

| # | Phase | Goal | Done when | Status |
| --- | --- | --- | --- | --- |
| 1 | Vertical slice | Third-person controller, flashlight, post-processing, procedural audio, note -> keycard -> door | Playable in browser | **Done** |
| 2 | Creature AI | A hunter that reacts to sound and sight, caught/retry flow, `?debug` readout | Playtested and tuned | Merged, **untested** |
| 3 | Day/night + safe room | Day, dusk, night, dawn cycle. Creature only active at night. Waiting room is a safe zone. | A full day cycle plays; creature can't enter the safe room; Z skips the night | Code complete, **untested** |
| 4 | Lamp fuel | Lamps need fuel gathered by day, so you must plan for the night | Safe room goes dark if fuel runs out; fuel is found/used | Planned |
| 5 | The town outside | Small outdoor street (streets, a few buildings) where roads loop back; more scavenge spots | Walk out the door, explore, return before dusk | Planned |
| 6 | Voices at the door | At night something outside the door speaks and knocks. Opening it is the mistake. Possible human-form disguise with learnable tells. | A knock/voice event that can kill you if you open | Planned |
| 7 | Mystery and ending | Notes/clues that hint at why the town exists; a real way out (or a real ending) | A playable start-to-finish run | Planned |
| 8 | Look, sound, polish | PS1-style look or real models, spatial audio, hiding spots, first-person camera test, quality settings, FPS counter, menus | Ready to share (itch.io / Pages) | Planned |

Rule of thumb: **playtest after every phase** before starting the next. Keep each phase small enough to finish in a weekend.

## Player model upgrade (side task)

Problem: the player is built from boxes and spheres, so it looks like a Minecraft figure.

- **Option 1 (procedural):** rebuild the rig with rounded parts, bending knees/elbows, clothing details, flashlight in hand. No files needed. Claude can do this at any time.
- **Option 2 (real model):** load a rigged `.glb` with animations. **Folder created:** `public/models/` (see `public/models/README.md` for the exact requirements). The owner needs to add `player.glb` (CC0 sources: Quaternius, Kenney) and a line in `CREDITS.md`.
- **Option 3:** try a first-person camera instead (the body is then barely visible). Was suggested for playtesting anyway.

Decision pending: owner has asked for the folder (done). When `player.glb` appears in `public/models/`:
1. Write a loader using `GLTFLoader` (`three/addons/loaders/GLTFLoader.js`) and `AnimationMixer`.
2. Print the animation clip names to the console, then map them: idle, walk, run (sprint), crouch (fallback: scale the walk clip).
3. Keep the box character as a fallback if the file fails to load.
4. Match the model's facing to the player's forward vector `(-sin(face), -cos(face))`, set its height to about 1.75 m, keep the flashlight attached to the right hand bone if one exists.

## Phase 3 design (implemented)

| Thing | Rule |
| --- | --- |
| Cycle | day 120 s, dusk 40 s, night 75 s, dawn 15 s (tunable at the top of `src/daynight.js`). Time only runs while playing (not paused, not dead). |
| Creature | Only active at **night**. It appears at the waypoint farthest from the player when night starts, and vanishes at dawn (`creature.activate()` / `deactivate()`). |
| Safe room | The waiting room (`safeZones` in `src/world.js`, checked with `world.inSafe(x, z)`). The creature treats it as a solid block (can't path into it), can't see into it, ignores noises made inside it, and can't catch you inside. If it is chasing you when you step in, it gives up and searches. It lurks at the doorway. |
| Readable rule | The safe room's lamp does not flicker (steady light = safe). Every other lamp still flickers. |
| Sleep | Press **Z** inside the safe room at night to skip to dawn. A prompt shows when available. |
| Dusk | Siren (three blips) and a toast warning to get back to the safe room. Clock turns red at dusk and night. |
| Visuals | Ambient light colour/intensity and fog follow `dn.darkness` (0 day, 1 night) in `applyDarkness()` in `src/main.js`. Only intensity/colour change, never the number of lights (avoids shader recompile hitches). |
| HUD | Clock at the top right: `Day N · Phase m:ss`. `?debug` also shows phase, whether you're safe, and creature state. |
| Death | "Try again" respawns you in the waiting room; the creature is moved far away but keeps its active/dormant state; the clock keeps its phase. |

## Checklist

- [x] Review fixes merged (PR #1), creature AI merged (PR #2)
- [x] `package-lock.json` (owner), MIT `LICENSE`
- [x] Phases documented
- [x] Phase 3: `src/daynight.js`, `world.js` safe zones, `creature.js` active flag and safe-zone rules, `index.html` clock, `main.js` wiring, README
- [x] `public/models/` folder and `CREDITS.md` created
- [ ] Owner adds `public/models/player.glb` (or chooses option 1 / 3), then the player model is swapped in
- [ ] `.github/workflows/deploy.yml`: **blocked**, the token is refused under `.github/workflows` (needs the `workflow` scope, or the owner adds the file by hand). Content: Node 20, `cache: npm`, `npm ci`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`, permissions `contents: read`, `pages: write`, `id-token: write`.
- [ ] **Playtest phases 2 and 3** (needs a human)
- [ ] Fix whatever the playtest finds, then start Phase 4

## Playtest checklist

Phase 2 (creature):
1. `npm install && npm run dev`, open the URL with `?debug`. Check the browser console for errors first.
2. Walk normally: does it investigate within about 6 m? Sprint: within about 11 m? Crouch: only when very close? (The creature is dormant until night, so wait for night, or temporarily set `day`/`dusk` to a few seconds in `src/daynight.js`.)
3. Get seen, then run: can you escape by breaking line of sight, flashlight off, or outrunning it while stamina lasts?
4. Does it ever get stuck on a wall or prop?
5. Does "Try again" work every time?

Phase 3 (day/night):
1. Does the room get visibly darker from day to dusk to night, and brighter at dawn?
2. At night, can you stand in the waiting room safely while the creature lurks outside? Can it ever enter or catch you there?
3. If it chases you and you step into the waiting room, does it give up?
4. Does Z skip the night, and does the creature vanish at dawn?
5. Is the day long enough to fetch the keycard and get back? Is the night too boring or too short?

Write results under "Playtest notes".

## Playtest notes

_(empty, add findings here)_

## Known risks (untested code)

- Nothing has been run or built. Any typo will show up as a console error on first load.
- Waypoints were placed by hand. If the creature walks into a wall or never reaches a room, adjust `waypoints` in `src/world.js`.
- Daytime ambient light is a guess (colour `0x8ea39d`, intensity 1.5). Tune it in `applyDarkness()` if the day looks flat or too bright.
- The first night may feel empty if the creature spawns far away. Its `huntBias` makes it drift toward the door.
- The dusk siren uses `setTimeout`, so pausing during the siren can leave a late tone.
- Pointer lock after "Try again" depends on the browser accepting it right after exiting lock. There is a one-time retry, then the start menu comes back.

## Resume notes (for a new Claude session)

- Repo: `voidsgnl/escape-from-harrow`. Read this file, then `src/creature.js` and `src/daynight.js`.
- Commit directly to `main` (owner's request).
- The GitHub token **cannot create files under `.github/workflows`**. Don't retry; ask the owner.
- `push_files` failed in earlier sessions. Use `create_or_update_file` **one file at a time**, passing the current `sha` when updating (read it with `get_file_contents`).
- Claude cannot upload binary files (models, audio) to the repo; the owner must add them.
- Network is off in the Claude sandbox, so nothing here has been run or built.
- Conventions: Three.js ^0.170, Vite, plain JS modules, no framework. Player forward vector is `(-sin(face), -cos(face))`.

## Log

- 2026-11-28: Review fixes (PR #1) merged. Creature AI built, PR #2 opened.
- 2026-11-29: PR #2 merged. `package-lock.json` added by owner. MIT `LICENSE` added. Owner chose a *FROM*-like feel (night danger, light protects). Phases documented.
- 2026-11-29: Phase 3 built directly on `main`: `daynight.js`, safe zones, creature active flag, clock HUD, Z to wait for dawn, README updated. Awaiting playtest.
- 2026-11-29: Owner wants a more human-looking player (currently box/Minecraft style). Created `public/models/` (with README of requirements) and `CREDITS.md`. Waiting for `player.glb`.
