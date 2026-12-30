# Production asset integration guide

The browser build supports an optional authored enemy model at `assets/arthur-voss.glb`. The repository intentionally does not bundle third-party character, mocap, texture or voice assets without a verifiable licence.

## Arthur Voss character requirements

- Deliver one GLB named `arthur-voss.glb`, with the character facing local +Z and the origin at the soles of the feet.
- Use metre-scale dimensions: target height 1.75–1.95 m. The runtime applies a unit scale.
- Include a humanoid skeleton and physically based materials. Embed base-colour, normal, roughness and metallic maps in the GLB; use 2K maps as a practical web target and 4K only where justified.
- Include facial morph targets where available. Runtime expression hooks recognise names containing `angry`, `rage`, `browdown`, `frown`, `suspicious`, `concern`, `browinnerup` and `neutral`.
- Include animation clips named with these words: `Idle`, `Walk`, `Run`, and optionally `Attack`. The runtime selects idle/walk/run based on enemy state. An attack clip can be added to the same GLB for a future authored takedown sequence.
- Keep the mesh optimised for WebGL (ideally under 80k triangles for the enemy), use compressed textures, and test skinning on mobile GPUs.

If the file is absent or fails to load, the game keeps its procedural fallback character.

## Mansion environment

The current mansion is built from procedural geometry and generated surface textures. For a high-end art pass, author modular GLB room kits (walls, doorframes, skirting, stairs, furniture and clutter) with consistent metre scale, lightmap-friendly UVs and PBR materials. Keep collision meshes simple and separate from decorative meshes. Use 2K texture sets for hero props and 1K for background assets. Avoid baking dynamic flashlight illumination into albedo textures.

## Audio and voice

The runtime already creates positional HRTF breathing around Arthur and synthesised ambience/footsteps. For final production, record original voice performances (WAV, 48 kHz, 24-bit masters), edit dialogue into short OGG/MP3 delivery clips, and author room tone, cloth, footsteps, door, prop and scare layers as separate stems. Obtain written performer releases and music/sound licences. Do not use cloned celebrity voices or unlicensed game/movie audio.

## Provenance checklist

For every imported file, record the creator, source URL, exact licence, attribution text, modification notes and date acquired. Do not commit assets unless the licence explicitly permits redistribution in this public repository. Use original commissioned work or assets with clear commercial redistribution rights for a public competition build.
