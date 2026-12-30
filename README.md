# Behind the Apron — Hollow House (3D)

A first-person stealth-investigation horror game for modern browsers. The project is a static website: Three.js is loaded from jsDelivr and no build step is required.

## Run locally

Serve this folder over HTTP (ES modules do not work reliably from file URLs):

```bash
python3 -m http.server 8080
```

Open http://localhost:8080.

## Controls

- WASD / arrows: move
- Mouse: look (click the scene to recapture pointer)
- Shift: sneak quietly
- Ctrl: sprint (uses stamina)
- E near a wardrobe or pantry cupboard: hide; E again to emerge
- E: interact with clues, chores and exit
- F: toggle flashlight
- Tab: evidence journal
- Esc: pause / release pointer

Touch devices include an on-screen movement pad and action buttons. Desktop with headphones is recommended.

## Game loop

Complete three household duties to protect your cover, then search the house for evidence. Arthur Voss patrols, investigates loud footsteps, sees the player in his field of view, searches the last known location and pursues when alerted. Hide in the study wardrobe or pantry cupboard to break line of sight. Sprinting consumes stamina and makes more noise; sneaking is slower and quieter. Cinematic bloom, procedural surface maps, first-person head motion, character movement and heartbeat cues reinforce the atmosphere. Collect at least three of five clues and escape through the front entrance. Three outcomes are possible: a narrow escape with the minimum evidence, an investigation ending with four or more clues, and a secret complete-record ending when all five clues and all three duties are completed. A one-time scripted apparition interrupts the first cold-room investigation. Suspicion rises when the player is detected and falls slowly while the house is calm. Replay the case to uncover the alternate outcomes.

## Project structure

- `index.html` — game shell, HUD and menus
- `styles.css` — responsive cinematic interface
- `src/game.js` — Three.js scene, controls, AI, interactions and procedural audio

## Deployment

A GitHub Actions workflow publishes the static game to GitHub Pages on pushes to the default branch. In repository Settings → Pages, select GitHub Actions as the deployment source if needed.

## Assets and production integration

The environment, character fallback, sound synthesis and gameplay code are procedurally created for this prototype. The runtime can load an authored `assets/arthur-voss.glb` with idle/walk/run clips and recognised facial morph targets; it falls back to the procedural character if the file is not present. HRTF positional enemy breathing is included. See [assets/README.md](assets/README.md) for the model, PBR environment, mocap, voice recording and licensing specifications. No third-party photorealistic model, motion-capture performance or recorded voice is bundled; those require sourced or commissioned assets with redistribution rights. Three.js is loaded from its public CDN distribution.
