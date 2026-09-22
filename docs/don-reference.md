# Don Khvoshcheone — volumetric character pass

Base: deployed/merged main `716a675` (PR #12). This is a Don-only art, animation
and audio revision: no rules, route, office, Denis or Sasha redesign.

## What changed

- An authored elongated humanoid, ragged suit/shirt/tie, exposed tendons, cables,
  riveted restraints, sparse individual grey hairs and curved metal talons.
- Actual hollow orbital/oral geometry, an articulated lower jaw, three dental
  rows per arch (84 solid teeth). No face image, stretched sprite or alpha plane.
- Thirty deform bones including separate fingers. Original Idle, Walk, Chase
  and Attack clips: alternating steps, delayed arms, short asymmetric neck snaps,
  shivering wrists and fingers. This is authored FK, not downloaded mocap.
- Uniform fitting retains proportions. Ground-support sampling is bounded per
  mesh; the existing doorway crouch still lets Don pass doors.
- Object-space procedural PBR skin/wool/steel wear and vertex pigmentation;
  the tiny details are shading, but silhouette, mouth, teeth and accessories are
  actual geometry. No claim of hand-sculpted photorealism or exact image matching.
- Metallic server-event footfalls with loose hardware/rattle. A stuttering
  formant-shaped sob periodically comes from head height with distance and floor
  gating; jaw opening uses the same timing envelope. Synthetic voice design.
- The scare renders the same skinned model, replacing the old photographic
  full-screen face. Existing renderer, master volume and limiter are reused.
  Reduced-motion mode disables the camera jolt/approach.

## Rebuild and inspect

`blender -b -t 2 --python-exit-code 1 --python scripts/prepare-don-reference.py`

The full authoring script is versioned. It also saves an editable local Blender
scene to `.art-staging/generated/don-reference.blend`. Mesh/bone/action inventory
is in [don-source-inventory.json](don-source-inventory.json). No new external
model or texture licensing dependency is introduced; the reference is not shipped.

## Verification

Focused scenario: `node tests/don-reference-browser.mjs`.
It validates actual skins/three row meshes, absence of image maps, contact/door
bounds, rendered front/back/action poses, real keyboard movement, the real catch
state/UI path and exactly one scream. Offline WebAudio verifies near/far/mute
without broadcasting test screams. [Numerical results](don-reference-verification.json).

Additional release gates: unit/network suite, production build, all-floor
lighting and the production single-player / three-client browser scenario.
The release PR records their final outcomes. Automated checks do not establish
subjective scariness or a preferred final sound mix.

## In-game review frames

![Encounter](screenshots/don-reference/encounter.png)
![Front](screenshots/don-reference/front.png)
![Mouth geometry](screenshots/don-reference/mouth.png)
![Attack](screenshots/don-reference/Attack.png)
![Scare](screenshots/don-reference/scare.png)
