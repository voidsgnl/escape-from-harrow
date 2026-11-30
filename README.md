# Escape from Harrow

A third-person 3D horror escape game that runs in the browser. You wake up in an abandoned hospital in a town you can't leave. By day you scavenge. When the light fades, something comes out of the dark and hunts you. A steady light is the only thing it will not cross, and that light burns fuel.

Built with Three.js and Vite. Most of the game is procedural, so the only asset files are the character models in `public/models/`.

## Play locally

```bash
npm install
npm run dev
```

Open the URL Vite prints and click Start.

URL options (add to the address, for example `?debug&char=b`):

| Option | Effect |
| --- | --- |
| `?debug` | Show the creature's state, the phase, lamp fuel and whether you're safe |
| `?char=b` | Use another character model (letters a to r) |
| `?char=none` | Use the simple box character |
| `?flip` | Turn the character model around if it walks backwards |

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Sprint (uses stamina, and is loud) |
| C | Crouch (quiet) |
| F | Toggle flashlight |
| E | Interact (pick up, refuel the lamp, use things) |
| Z | Wait for dawn (only at night, inside the waiting room, with enough lamp fuel) |
| Esc | Pause |

## How it works

- **Day, dusk, night, dawn.** The creature only hunts at night.
- **The waiting room is safe** while its lamp has fuel. The creature can't enter it, see into it, or hear you inside.
- **The lamp burns fuel** from dusk to dawn. Bring fuel cans back from the supply room by day and pour them into the tank under the lamp. If the lamp goes out, the room is no longer safe.
- **The creature hunts by sound and sight.** Crouching is quiet, walking is moderate, sprinting is loud. Your flashlight helps it see you.

## Deploy

Pushes to `main` build and publish to GitHub Pages through `.github/workflows/deploy.yml` (not added yet, see `TRACK.md`).
Turn it on once under Settings > Pages > Build and deployment > Source: GitHub Actions.

## Status

Work is planned in phases. The detailed plan, design decisions and playtest checklists are in [`TRACK.md`](TRACK.md).

1. Vertical slice (controller, flashlight, atmosphere, note, keycard, door): **done**
2. Creature AI that hunts by sound and sight: merged, needs playtesting
3. Day/night cycle and a safe room: merged, needs playtesting
4. Lamp fuel: code written, needs playtesting
5. The town outside
6. Voices at the door
7. Mystery and ending
8. Look, sound and polish

## License

MIT, see [`LICENSE`](LICENSE). Third-party assets are listed in [`CREDITS.md`](CREDITS.md).
