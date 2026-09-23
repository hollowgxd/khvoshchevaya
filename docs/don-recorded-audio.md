# Don — operator recordings (2026-09-23)

Audio-only follow-up to PR #13. The user approved the current character and
supplied four WAVs, then requested only the sound fix and no full playtest.
Quadruped chase / tongue animation is deferred, not implemented in this patch.

- `footsteps`: six impact regions from the 14-second supplied recording; each
  server footfall plays a 650 ms region with short fades. Same-floor HRTF,
  explicit smooth gain curve, full silence at 18 m, muffled distant transients.
- `jumpscare`: complete 4.275 s recording, louder normalization target (-11 LUFS)
  and 1.65 sample gain. Existing master volume and limiter still apply.
- `breathing`: complete 2.292 s recording every 5.6 s when Don is near/on the same
  floor; no overlapping breaths, follows Don's position, muted on stun/end.
- `stunned_autotune_screech_x2_loud`: complete recording with four filtered
  corridor echo taps. Office-wide stereo signal, intentionally not filtered by
  listener floor/distance. Authoritative `donStunned` event, only for actual Don
  hits: entering manual AC or operator AC hitting Don's floor. No scream for
  merely activating AC elsewhere, no Don sound when only Sasha is hit, no
  repeated per-tick stun scream. Reconnect history uses existing stale-event guard.

Derivatives: 48 kHz MP3, 160 kbps. Spatial files are mono; scare/stun retain
stereo. Sources remain in the inbound media store, unchanged. Source hashes,
normalization targets and impact offsets: `public/audio/don/recordings.json`.
User-provided audio: no CC0/third-party license is asserted. Rebuild using
`python scripts/prepare-don-audio.py INPUT_DIRECTORY` with the four original WAVs.

Loading is asynchronous to retain the start-button pointer-lock gesture.
Existing synthesis is a fallback only while recordings load or if fetching fails;
successfully loaded samples replace, not layer over, the synthetic versions.

Verification scope: file inspection/conversion, code review and production build.
No unit, browser, multiplayer or subjective listening run was performed for this
patch, per the user's request to skip testing. AI, cooldowns, stun durations,
models, animation, Sasha and office geometry were not changed; server edits only
emit the audio notification at the existing successful-stun sites.
