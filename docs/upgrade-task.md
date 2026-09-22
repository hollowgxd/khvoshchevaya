# Rigged horror and service street — verification

Date: 2026-09-22. Base: main `8a7d581` (deployed PR #11).
Branch: `feat/rigged-horror-street`. The release continues the current main lineage.

## Completed gates

- 66/66 unit and network tests; production build (existing bundle-size warning).
- Four-floor lightmap bake: 3977 / 4175 / 4519 / 4682 charts. All atlases fit 2048².
- Focused rig/street journey with actual E exit, WASD southeast-corner traversal,
  E anchor, and M map. The direct shortcut crosses authoritative building collision.
- Chat controls, HTML escaping, private cheat and pointer-lock restoration.
- Actual imported models, 32 office replacement groups; audio energy and mute.
- Full second act: wiring, key-card, cinematic, rope, Denis, AC, USB and fire handoff.
- Fire: voting, cameras, mouse-driven generator, GPON/window, solo anchor,
  operator rescue and transformer victory. The second solo tab was slow under
  continuous software rendering but completed successfully. The harness now pauses
  redundant draws between assertions (not simulation or networking).
- Final production four-floor lighting / emergency power check, without flashlight.
- Final production three-client E2E: lobby, simultaneous ready/start, movement,
  lift, map, fragments, collapse, act-two entry, skinned colleagues, flashlight,
  colors/nicknames and player shadows. No page errors in any completed suite.
- All temporary browser/server processes stopped before release.

## Character evidence

- Don: 10,428 triangles, five skinned meshes, 26 bones (25 source + authored Jaw).
- Idle / Walk / Chase / Attack are **game-authored**, not advertised source clips.
- Measured mesh deformation: 0.2133 m between sampled poses.
- Lowest contact: floating-point zero; standing height ≤3.09 m, doorway ≤2.20 m.
- Denis: Head / Chest / WristR sockets; relative matrix drift ≤5.56e-16 across
  120 animation samples, with real accessory motion (~0.041 m).
- Co-op colleagues: original Quaternius Idle_Neutral / Walk / Run clips.
- Sasha GLB SHA256 is unchanged from main:
  `df761a7bf850ef0cf85a1a077f592f7e581c7c6b2caf8567661e3a06b47a4682`.

## Scope / remaining art limits

Paid Nightmare Flesh Spawn was not acquired. Don is adapted from the licensed
CC0 Crawlmaster source. The environment combines imported props with detailed
authored geometry and PBR textures, not a claim that every object was downloaded.
The invisible first-person shadow proxy and fire suit overlays are retained.
Subjective horror/readability and sound balance still benefit from human play.

## Review frames

- [Don](screenshots/rig-street/don.png)
- [Service street](screenshots/rig-street/street.png)
- [Outdoor map](screenshots/rig-street/map.png)

Local detailed logs/screenshots: `test-results/upgrade-*` (not shipped).
Licenses and rebuild instructions: [art-assets.md](art-assets.md).
