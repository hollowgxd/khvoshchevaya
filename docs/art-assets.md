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

## Full-rig / PBR / street revision (2026-09-22)

`don-rigged.glb` supersedes the cropped Don cavity in both gameplay and cinematic
actors. Source: Crawlmaster from [Nightmare Monsters](https://opengameart.org/content/nightmare-monsters),
Teh_Bucket, organic maps by Joao Paulo, CC0. Full FBX mesh + 25 source deform bones and an authored jaw bone;
no usable source clips. `scripts/prepare-don-nightmare.py` rebuilds portable
opaque PBR, adds weighted grey hair and authors Idle/Walk/Chase/Attack actions.
The old procedural Don body is no longer the rendered character or a fallback.
Original source inventory and retained objects: `docs/don-source-inventory.json`.
Missing source alpha and absolute Windows image paths are not preserved.

Rebuild with Blender 4.5.4:
```
blender -b --python scripts/prepare-don-nightmare.py -- .art-staging/vividcharacters public/models/horror/don-rigged.glb
```

Denis uses the existing source idle clip. Glasses, chest badge and tablet mount
on Head / Chest / Wrist.R via affine bone-local sockets; no nonuniform-scale
TRS decomposition. Rigid trouser overlays removed: the original skinned legs
are retained. Sasha's approved source, shield, apron and gait are unchanged.

Metal/wood surfaces now use local ambientCG Metal046B / Wood051 1K color,
OpenGL normal and roughness maps (CC0), with anisotropic filtering and correct
color spaces. No randomly offset color-only normal mismatch. Runtime-authored
rack rails, vented bays, screws, patch leads, drawer fronts, edge strips and door
panels complement the imported props. These construction details are authored
geometry, **not** claims of newly downloaded furniture meshes. Other furnishing
families still use the existing authored geometry / procedural surfaces.

`shared/exterior.js` defines the building bounds, street bounds and collision
footprints also consumed by the renderer. The south exit ends immediately
outside the physical aperture at (54,51); the east window cable ends at (64,17).
The player walks around the southeast corner to reach it. Cars, bins, benches,
planters, lamp posts and transformer share visual/collision placements.

Review additions: local ambientCG Concrete034 / Asphalt012 / Tiles074 materials
for facade/pavement, roadway and interior floors. Steel albedo is lifted in the
material shader to keep panel edges legible. Exterior includes glazed window
frames, drains, pavement seams, service signs, dead branch planters and bevelled
car shells. Street lights are enabled only for an outdoor observer to avoid
adding global fill to the interior. All new street shapes remain authored meshes,
not falsely attributed downloaded models. Don includes weighted torn lapels and
persisted pale organic albedo; its locomotion contact pass samples cached sole
vertices rather than reskinning the entire body on the CPU every frame.

Remote co-op players now also load the Quaternius skin and its original
Idle_Neutral / Walk / Run clips. Shirt colors are applied to the source clothing
material; name panels and the flashlight are bone-mounted. The primitive
first-person shadow proxy and fire-suit overlays are intentionally retained;
this release does not claim that every authored mesh has been replaced.
Sasha's source GLB remains byte-identical to deployed PR #11.

Final verification and review frames: [upgrade-task.md](upgrade-task.md).

## Volumetric reference Don (2026-09-23)

The current `don-rigged.glb` replaces the historical Crawlmaster derivative above.
It is authored mesh/rig work from the operator's visual reference, generated by
`scripts/prepare-don-reference.py`; no downloaded geometry or image of the face is
used in this derivative. The reference image itself is not shipped. Historical
source attribution remains for older retained assets, not as provenance of this
new mesh. The generator and animation curves are versioned; a local editable
Blender scene is saved to `.art-staging/generated/don-reference.blend` on rebuild.

```sh
blender -b -t 2 --python-exit-code 1 --python scripts/prepare-don-reference.py
```

Thirty bones deform the torso, jaw, limbs and ten individual fingers. Four
original FK clips (Idle/Walk/Chase/Attack) include staggered limb motion, brief
neck snaps and finger contractions; these are authored, not motion capture.
The recessed oral cavity contains three upper and three lower dental arches
(84 solid teeth total). Tattered cloth has real thickness and missing patches;
hair, sinews, cables, rivets and talons are volumetric meshes. No billboard,
alpha card, face projection or bitmap map is used on the new Don. Vertex color
and object-space procedural PBR wear provide surface variation; the exported
GLB's geometry/vertex pigments work without the game's extra microdetail shader.

Only this character opts into aspect-preserving fit and preserved material
roughness/metalness. Other characters keep their original material pipeline.
The scare now renders this same articulated model using the existing WebGL
renderer instead of the former `don-face-v2.png` overlay. Reduced-motion mode
removes the camera jolt and approach. The old image files remain unused by Don.

Metal footfalls follow server step events; the gait reconciles with the server's
0.8-second foot phase. Synthesized, formant-shaped sobs originate at head height,
with matching jaw movement, distance attenuation and floor/range/stun gating.
Rejoins do not replay missed vocal cycles. These are synthetic sound-design
voices, not recordings of a human performer. Existing master volume/limiter and
Sasha's audio are preserved.
