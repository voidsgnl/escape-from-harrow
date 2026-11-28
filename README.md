# Escape from Harrow

A third-person 3D horror escape game that runs in the browser. You wake up in an abandoned hospital at night, and something is walking the halls.

Built with Three.js and Vite. Everything in this phase is procedural, so there are no model, texture or audio files yet.

## Play locally

```bash
npm install
npm run dev
```

Open the URL Vite prints and click Start.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Sprint (uses stamina) |
| C | Crouch |
| F | Toggle flashlight |
| E | Interact |
| Esc | Pause |

## Deploy

Pushes to `main` build and publish to GitHub Pages through `.github/workflows/deploy.yml`.
Turn it on once under Settings > Pages > Build and deployment > Source: GitHub Actions.

## Status

**Phase 1 (done):** third-person controller with a collision-aware over-the-shoulder camera, animated character, flashlight with shadows, flickering lights, post-processing (bloom, vignette, grain), procedural audio, and a small playable slice: read a note, find a keycard, unlock a door.

**Next:**

- Phase 2: larger campus level, props and decals
- Phase 3: inventory, puzzles, save system
- Phase 4: creature AI with navmesh, hearing and hiding spots
- Phase 5: real models, animations and spatial audio
- Phase 6: menus, endings and polish
