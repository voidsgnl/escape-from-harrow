# Models folder

Put 3D model files here. Vite serves everything in `public/` as-is, so a file at `public/models/character-a.glb` is loaded in the game as `models/character-a.glb` (relative path, works on GitHub Pages).

## What is here now

- `character-a.glb` to `character-r.glb`: 18 rigged characters (about 110 KB each).
- `Textures/`: the textures those models use. **Keep this folder next to the models**, the `.glb` files load their textures from it.

## How the game uses them

`src/character.js` loads one character, scales it to 1.75 m, and plays its animations. `src/player.js` picks which one:

| URL | Result |
| --- | --- |
| (nothing) | uses `character-a.glb` |
| `?char=b` | uses `character-b.glb` (any letter a to z that exists) |
| `?char=none` | uses the old box character |
| `?flip` | turns the model around, if it walks backwards |

If the model can't be loaded, the game keeps the box character and prints a warning in the browser console.

**Animations** are matched by name (upper or lower case, partial match): `idle`, `walk`, `sprint` or `run`, `crouch`. The names found in the file are printed in the browser console (look for `[character]`). If the character stays in a T-pose or doesn't animate, copy that console line and send it to Claude.

## Other models (later)

| File | What it is | Needed by |
| --- | --- | --- |
| `creature.glb` | _(optional)_ the creature's true form | Phase 8 |
| a second `character-*.glb` | the creature's human disguise | Phase 6 |

## Adding or changing models

- **Format:** glTF binary (`.glb`), humanoid, rigged, ideally under 5 MB.
- **Licenses:** only use files you're allowed to put in a public repository. Prefer **CC0**. Mixamo and similar sites often forbid redistributing the raw files.
- Add a line to [`CREDITS.md`](../../CREDITS.md) for each source.
- Unused characters still get copied into the build. Once you've picked the ones you want, you can delete the rest to keep the download small.

On GitHub: open this folder, **Add file > Upload files**, and commit to `main`.
