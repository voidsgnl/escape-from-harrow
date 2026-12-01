# Models folder

Put 3D model files here. Vite serves everything in `public/` as-is, so a file at `public/models/character-a.glb` is loaded in the game as `models/character-a.glb` (relative path, works on GitHub Pages).

## What is here now

| File | Texture | Use |
| --- | --- | --- |
| `character-a.glb` | `Textures/texture-a.png` | The player (default) |
| `character-b.glb` | `Textures/texture-b.png` | Spare, planned for the creature's human disguise (Phase 6) |
| `character-c.glb` | `Textures/texture-c.png` | Spare |

Each character uses its own texture file with the same letter. **Keep a model and its texture together**: delete or add both.

## How the game uses them

`src/character.js` loads one character, scales it to 1.75 m, and plays its animations. `src/player.js` picks which one:

| URL | Result |
| --- | --- |
| (nothing) | uses `character-a.glb` |
| `?char=b` | uses `character-b.glb` (any letter whose file exists) |
| `?char=none` | uses the old box character |
| `?flip` | turns the model around, if it walks backwards |

If the model can't be loaded (for example the letter doesn't exist), the game keeps the box character and prints a warning in the browser console.

**Animations** are matched by name (upper or lower case, partial match): `idle`, `walk`, `sprint` or `run`, `crouch`. The names found in the file are printed in the browser console (look for `[character]`). If the character stays in a T-pose or doesn't animate, copy that console line and send it to Claude.

## Other models (later)

| File | What it is | Needed by |
| --- | --- | --- |
| `creature.glb` | _(optional)_ the creature's true form | Phase 8 |

## Adding or changing models

- **Format:** glTF binary (`.glb`), humanoid, rigged, ideally under 5 MB.
- **Licenses:** only use files you're allowed to put in a public repository. Prefer **CC0**. Mixamo and similar sites often forbid redistributing the raw files.
- Add a line to [`CREDITS.md`](../../CREDITS.md) for each source.
- To remove a character, delete both `character-x.glb` and `Textures/texture-x.png`. Don't delete `character-a` unless you also change the default letter in `src/player.js`.

On GitHub: open this folder, **Add file > Upload files**, and commit to `main`.
