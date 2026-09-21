# Horror asset pass

Base: deployed PR #10 (`6e9804e`), merged `main` at `aa2b909`.
Original paid/login-only choices were unavailable. The operator explicitly
authorized freely downloadable alternatives. No purchased asset is included.

## Sources and derivatives

| Runtime file | Source / author | License | Changes |
|---|---|---|---|
| don-body.glb | [Angler Man 3D](https://opengameart.org/content/angler-man-3d), piacenti; concept 5hiroi | CC BY 3.0 | Cropped toothed cavity, rebuilt PBR, reduced maps; fitted into original Don ribcage, not used as a fish character |
| sasha-body.glb | [Rigged textured Barbarian](https://opengameart.org/content/rigged-textured-barbarian), thecubber, commissioned by OpenGameArt.org community | CC BY 3.0 (chosen from offered licenses) | Removed fantasy armor/hair, rebuilt materials, reduced textures, retained rig; custom welding shield/apron |
| denis.glb | [Ultimate Modular Men](https://poly.pizza/bundle/Ultimate-Modular-Men-Pack-ZiH8muWqwQ), Quaternius | CC0 | Hoodie character, muted palette; trousers, glasses, badge, tablet added in scene |
| tablet.glb | [Tablet](https://poly.pizza/m/2LxocCCiDy-), Poly by Google | CC BY | Scaled/recolored accessory |
| laptop.glb | [Laptop](https://poly.pizza/m/GnbwSUiVty), Kenney | CC0 | Scaled/recolored desk prop |
| crt.glb | [Old CRT](https://opengameart.org/content/old-crt-monitor-tv), DREAM_SEARCH_REPEAT | CC0 | Converted shader-only Blender material to PBR, fitted to desk |
| shelf.glb | [Old shelves](https://opengameart.org/content/old-shelves), DREAM_SEARCH_REPEAT | CC0 | Converted materials, rescaled and rotated to existing shelf footprint |
| switch.glb | [Ethernet switch](https://opengameart.org/content/ethernet-switch), DREAM_SEARCH_REPEAT | CC0 | Converted materials, rack-mounted |
| modem.glb | [Modern modem](https://opengameart.org/content/modern-modem), DREAM_SEARCH_REPEAT | CC0 | Converted materials, rack-mounted |

Attribution ships in `public/THIRD_PARTY_NOTICES.txt`. Sources are staged locally
in `.art-staging` (excluded from Git); only derivatives are published.

Archive SHA256:
- Angler animated zip: `fc749c49c50f3c2f8947b08649882ce66aef7275924657b01143d397b178b168`
- Barbarian zip: `9179b82714eab20db9ec4e6605ea1eb875d447c8b95afedf9ab85c43aece25e2`

## Rebuilding

Use Blender 4.5 LTS, the original `.blend` and `scripts/prepare-horror-assets.py`:

```
blender -b SOURCE.blend --python-exit-code 1 --python scripts/prepare-horror-assets.py -- don public/models/horror/don-body.glb
```

Kinds: `don`, `sasha`, `crt`, `shelf`, `switch`, `modem`. Resize character textures
to 1024 with `@gltf-transform/cli resize` after export. Don uses existing explicit
ground-contact limb animation; Sasha uses the imported deform bones with gait
phase driven by travelled distance. Denis retains the source idle clip.

Models are fetched once per client, cloned with skeleton-aware cloning, and
load asynchronously. Original models/props remain as failure fallbacks. Office
replacement counts are bounded per type and floor. Collision/AI/quest rules
are unchanged. Regenerate lightmaps when the static chart layout changes.

## Audio

Original Web Audio synthesis, no externally licensed audio files added. New
floor-local howls and distance-panned welding footsteps augment Don's metal
scrapes. All voices route through the existing volume control and compressor;
no forced maximum volume. Sasha cadence ignores teleports, joins, stuns and
other floors. Don's scare remains driven by the existing authoritative caught
event, avoiding duplicate playback.

## Verification

`tests/horror-assets-browser.mjs`: actual GLB loads, imported rig, office counts,
character renders, live audio energy and mute response.
`tests/chat-don-browser.mjs`: chat/cheat regression and imported Don dimensions,
ground contact and doorway crouch.
`tests/horror-cues.test.mjs`: step cadence and discontinuities.
Existing story/fire/multiplayer/lighting suites remain release gates.

Release verification completed 2026-09-21: 64/64 tests and production build;
asset/audio and chat/Don browser checks; general single-player/three-client E2E;
four-floor lighting including emergency power; full second-act storyline;
solo/coop GPON, exterior anchor, rescue and transformer victory. Browser suites
reported no page errors. Lighting/story/fire were rerun after a host restart.
Human playthrough for subjective art/audio balance remains unverified.
