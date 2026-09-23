# Don crawl and office furnishing refresh

Base: deployed PR #14, main `6d7c481`. Scope authorized September 23, 2026.

## Motion and sound

- Same volumetric Don, three dental rows and 84 teeth; no projected face images.
- 33 deform bones including a three-segment fleshy tongue. Idle, Walk, Chase,
  Attack are game-authored sampled skeletal clips, reproducible with
  `scripts/prepare-don-reference.py` (Blender 4.5.4).
- Slow walking has larger asymmetric leg/arm swings and delayed wrist spasms.
  Chase changes to a pitched, crouched quadruped with analytic two-link hand/foot
  targets baked to FK, staggered swing arcs, head counter-rotation and extended
  tongue. 0.8-second cycle; footfall cue interval changes to 0.4 seconds in chase.
- Movement speed, pursuit decisions, damage, hitboxes and interaction rules remain
  unchanged. Faster *animation* does not silently make escape harder.
- Sasha's local step uses the player heel/sole sound palette. Server shared AI
  no longer emits Don step/stair/recovery cues when evaluating Sasha.
- Supplied Don recordings, breath/scare/stun behavior and master volume retained.

## Surfaces and furnishing

- Continuous low-variation resin/linoleum floor, no Tiles074 and no floor grid.
  Floors 1–4: warm gray, slate blue, olive, muted burgundy. Stair treads and
  landings use Concrete034 independently of office floor palettes.
- 12 self-contained licensed Poly Haven GLBs replace desks, seating, storage,
  crates and electronics. Source files are staged separately, SHA256, authors
  and CC0 provenance in `office-asset-sources.json`. 1K color/normal/roughness
  textures retained; plant foliage optimized without removing its leaf shape.
- All 23 world prop types routed through imported furniture or authored solid
  equipment. Printer, water cooler, vending machine, toilet and basin are
  explicitly authored geometry, NOT claimed to be downloaded assets.
- Preserve prop positions, rotations and collision layout. Existing asset loading
  is cached; failed imported loads retain the prior furniture as a fallback.
- This is a mixed authored/PBR environment, not a claim that every architectural
  element or exterior vehicle is a purchased/scanned asset.

## Verification

- 68/68 unit/network tests, including Sasha stair/footstep isolation.
- Focused Don model/doorway/scare check passed: 182,392 triangles, 33 bones,
  four clips, three tooth-row meshes, zero bitmap face maps.
- Four-floor lightmaps rebaked after geometry changes.
- Final furnishing/animation visual check: all 103 placements across 23 prop
  types loaded, no visible fallback, eight Chase phases and animated tongue
  passed; minimum geometry height within 0.4 mm of the ground after correction.
- Production build passed (existing >500 kB bundle warning).
- Final production lighting: four actual camera heights/floors and emergency
  mode passed, no JavaScript errors. Corrected the previous lighting harness
  which changed floor metadata without updating camera height.
- Final production single-/three-client regression passed: real keyboard
  movement, map, elevator, audio, ten fragments, collapse, act-two entry,
  shared three-client start, remote flashlight and teammate appearances.
  No JavaScript errors.

## Review frames

![Crawl](screenshots/office-refresh/crawl-4.png)
![Workplace](screenshots/office-refresh/office-desk.png)
![Server rack](screenshots/office-refresh/equipment-rack.png)
![Sofa](screenshots/office-refresh/office-sofa.png)
![Printer](screenshots/office-refresh/equipment-printer.png)

The motion is deliberately distorted stylized horror, not a human mocap clip.
Subjective fright, comfort and audio balance still benefit from human play.

## Floor finishes (actual per-floor camera height)

![Floor 1](screenshots/office-refresh/baked-floor-1.png)
![Floor 2](screenshots/office-refresh/baked-floor-2.png)
![Floor 3](screenshots/office-refresh/baked-floor-3.png)
![Floor 4](screenshots/office-refresh/baked-floor-4.png)
