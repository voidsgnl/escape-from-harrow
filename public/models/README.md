# Models folder

Put 3D model files here. Vite serves everything in `public/` as-is, so a file at `public/models/player.glb` is loaded in the game as `models/player.glb` (relative path, works on GitHub Pages).

## Files the game will look for

| File | What it is | Needed by |
| --- | --- | --- |
| `player.glb` | The player character: a rigged humanoid with animations | Player model upgrade |
| `creature.glb` | _(optional, later)_ the creature's true form | Phase 8 |
| `creature_human.glb` | _(optional, later)_ the creature's human disguise | Phase 6 |

Until `player.glb` exists, the game keeps using the built-in box character, so nothing breaks if the folder is empty.

## What `player.glb` should look like

- **Format:** glTF binary (`.glb`), ideally under 5 MB.
- **Rig:** humanoid skeleton with skinning (a model that already moves in a viewer).
- **Size and pose:** about 1.7 to 1.8 m tall, standing upright, origin at the feet. The code will fix the facing direction if needed, so tell Claude which way it faces.
- **Animations** (names are matched loosely, upper or lower case, so `Idle`, `idle` and `Armature|Idle` all work):
  - `Idle`
  - `Walk`
  - `Run` (used for sprinting)
  - `Crouch` or `CrouchWalk` (optional, the code can fall back to scaling the walk animation)
- If your model's animation names differ, that's fine. Just tell Claude the names printed in the browser console (the loader will list them) and the mapping can be changed.

## Where to get a model

Only use files whose license lets you put them in a public repository. Prefer **CC0 / public domain** so there are no attribution rules.

- **Quaternius** (quaternius.com): free CC0 character packs, often rigged and animated.
- **Kenney** (kenney.nl): free CC0 asset packs.
- **Poly Pizza** (poly.pizza): mixed licenses, check each model's license (CC0 or CC-BY).
- **Mixamo** and similar sites: read the terms first. Many forbid redistributing the raw model files, which a public GitHub repo would do.

If the license requires credit (for example CC-BY), add a line to [`CREDITS.md`](../../CREDITS.md) in the repo root.

## How to add a file

On GitHub: open this folder, choose **Add file > Upload files**, drop `player.glb` in, and commit to `main`. Or copy it into `public/models/` locally and commit.

Then tell Claude it's there, and mention the animation names if you know them.
