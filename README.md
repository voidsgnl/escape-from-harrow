# Escape from Harrow

A third-person 3D horror escape game that runs in the browser. You wake up in an abandoned hospital in a town you can't leave. By day you scavenge. When the light fades, something comes out of the dark and hunts you. A steady light is the only thing it will not cross.

Built with Three.js and Vite. Everything so far is procedural, so there are no model, texture or audio files yet.

## Play locally

```bash
npm install
npm run dev
```

Open the URL Vite prints and click Start. Add `?debug` to the URL to see what the creature is doing.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Sprint (uses stamina, and is loud) |
| C | Crouch (quiet) |
| F | Toggle flashlight |
| E | Interact |
| Z | Wait for dawn (only at night, inside the waiting room) |
| Esc | Pause |

## Deploy

Pushes to `main` build and publish to GitHub Pages through `.github/workflows/deploy.yml` (not added yet, see `TRACK.md`).
Turn it on once under Settings > Pages > Build and deployment > Source: GitHub Actions.

## Status

Work is planned in phases. The detailed plan, design decisions and playtest checklists are in [`TRACK.md`](TRACK.md).

1. Vertical slice (controller, flashlight, atmosphere, note, keycard, door): **done**
2. Creature AI that hunts by sound and sight: merged, needs playtesting
3. Day/night cycle and a safe room: code written, needs playtesting
4. Lamp fuel
5. The town outside
6. Voices at the door
7. Mystery and ending
8. Look, sound and polish

## License

MIT, see [`LICENSE`](LICENSE).
