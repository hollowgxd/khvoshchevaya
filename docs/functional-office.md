# Functional office / department layout

Base: `66c8e25` (released PR #15). This update replaces the maze-like furnishing
rules with hand-authored department layouts. Character models, animations,
recordings, pursuit speed and story objectives are unchanged.

## Building

- Ground floor: goods receiving, pallets and cardboard cartons, pallet jack,
  component shelves and upright PC towers; production benches, drill presses,
  microscope quality-control stations and packing tables.
- Second floor: accounting workstations, document storage, reception, a long
  twelve-seat conference table, whiteboard, waiting area and employee merchandise.
- Third floor: development workstations with two physical monitors each,
  server racks with service aisles, UPS and a hardware test laboratory.
- Fourth floor: photography backdrop, tripod camera and softboxes, timber
  roof details, equipment/merch storage and an eccentric mixed-media workshop.
  Sasha's story room remains sealed until the original wiring/card sequence.

Removed detached maze walls, diagonal corridor cuts and coordinate-derived
furniture rotation. Room walls connect to each other; stairs, lift, north lift
access and the cross-wing evacuation corridor remain clear. Shelters are placed
against walls instead of floating among workstations. Object, document and fire
station positions were coordinated with the new layout; fire counts and rewards
are unchanged.

## Materials and shelter view

All floors are muted grey/warm-grey worn concrete: multiscale mottling, fine
aggregate, drag marks, oil/damp stains and hairline cracks. Stochastic sampling
breaks up visible tiling. No saturated floor palette or checker pattern.

The twenty shelters have hollow shells, shelves, hinges, handles, ID plates and
physical grilles. Their doors close when occupied. The hidden camera is inside,
at grille height, with limited look angles: metal obstructs the view above,
below and to the sides; only actual grille openings reveal the room. This is
not a fake full-screen grille overlay. Normal E interaction and exit remain.

## Asset provenance

Four additional Poly Haven CC0 assets: industrial microscope, drill press,
Camera 01 and cardboard box. Author/source hashes, original mesh inventory,
runtime hashes and file sizes are in [the source manifest](functional-office-sources.json).
The existing licensed desk, chair, shelves, cabinets and other imported assets
are reused. Pallet jack, pallet slats, monitor mounts, towers, merchandise,
softboxes, studio supports and the hollow shelter are authored geometry;
they are not presented as downloaded scans. Shelter materials reuse the existing
licensed scanned steel surface.

## Verification

Passed: 72 unit/network tests, production build, 139/139 loaded furnishing
groups, four-floor/emergency lighting and solo/three-client regression.
See [the verification report](functional-office-verification.json) and screenshots below. Automated checks cover world reachability, actual shelter entry/exit,
physical grille sight lines, loaded models, production build, lighting and the
single-player/multiplayer regression. Visual taste and chase balance still
benefit from human play; no photorealism claim is made.

## In-game views

### Warehouse

![Warehouse](screenshots/functional-office/warehouse.png)

### Production and quality control

![Production and quality control](screenshots/functional-office/production.png)

### Accounting

![Accounting](screenshots/functional-office/accounting.png)

### Conference room

![Conference room](screenshots/functional-office/meeting.png)

### Development

![Development](screenshots/functional-office/development.png)

### Server room

![Server room](screenshots/functional-office/servers.png)

### Attic photo studio

![Attic photo studio](screenshots/functional-office/studio.png)

### Attic workshop

![Attic workshop](screenshots/functional-office/attic.png)

### Inside the closed shelter

![Inside the closed shelter](screenshots/functional-office/inside-locker.png)
