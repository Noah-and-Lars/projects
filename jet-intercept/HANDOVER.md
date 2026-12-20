# Hand-over: INTERCEPT build chat (the PC)

Read `PLAN.md` (the shot list, decisions), `README.md` (how to run, files), `MODELS.md` (model check),
`CLOUDS.md` (cloud plan). High Command (the cloud chat) makes the build decisions and reviews previews.
It can't be messaged from here: the person relays (give them a paste-ready message).

## Where things stand (16 Dec 2026, evening)
- Models checked (C-17 and F-22, both CC BY, credits in `MODEL-LIBRARY.md` and `README.md`).
- Day-0 build done: C-17 gear hidden, all US markings painted out and fictional grey-blue ones in
  (`marks.py`; checked on the textures, preview `previews/c17-markings-swapped.jpg`); F-22s at 18.9 m,
  gear up, rust-red insignia projected on, pilot bust, missile as its own object, the stray ground part hidden.
- Story on the timeline (`timeline.py` + `animate.py`): all 630 frames keyed (planes, missile, torn
  engine, bay open/close with the model's own movement, pilot head turn, one shot camera with cuts).
  The hit is at frame 343; the 4-frame hold freezes on the fireball at 346-350, ignition at frame 258. The C-17 goes into the deck from frame 494.
- Effects (`fx.py`): camera-facing puffs rebuilt each frame by a frame handler: missile flame and
  white trail, the fireball, the engine fire and black smoke to the end, 10 burning debris chunks,
  three keyed lights (ignition flash, hit flash, engine fire glow), the shot-3 cloud volume.
- First test stills done (18 Dec, `previews/intercept-first-stills.jpg`, 3-5.5 s a frame at 40 %, 32 samples on
  the card). Round 2 fixed on the processor (`previews/intercept-stills-2-fixes.jpg`): exposure -1 with the
  AgX Punchy look (the old look name never applied), cloud towers 2.6x brighter and bigger, fire glow 0.3x and
  redder, and the hold now freezes on the fireball instead of the moment before it.
- Look checks without the card: the scratch `probe.py` pattern (build, `cycles.device = "CPU"`, 15-25 % size,
  16 samples) renders a frame in about 4 s on the processor.

## Next steps
1. Round 3 (High Command's 6 fixes, `previews/intercept-stills-3-mood.jpg`): warm sun + compositor grade (teal
   lift, warm gain, bloom), shaped cloud deck, F-22 gear posed up (file frame 1; the file lowers it over 50-140),
   darker pilot with a coated visor and the hose on the camera side, fireball with a hot core, colour ramp and
   spark streaks, shot 6 camera kept above the tops. Still weak: not golden enough, domes too even, the fireball
   lacks a clear yellow core and black smoke, the ignition flash whites out shot 4, shot 4b shows no missile,
   the pilot is still built from simple shapes (the person is fetching pilot models: check each licence).
   Round 4 (High Command's last pass, `previews/intercept-stills-4-golden.jpg`): golden hour (sun 9 deg at
   heading 135 = front-left rim light, orange key, warm horizon tint on the sky, warm haze and tower tint,
   exposure -1.5, warmer grade), the shot 4 ignition light down from 1.2e6 to 5e3 (`fx.IGN_PEAK`), shot 6 a
   close chase down into a clear hollow over the entry point (`clouds.HOLLOW_R`) with fog only below
   DECK_TOP + 20 m, so the plane is swallowed over frames 494-508 with the fire lighting the fog, and a
   squarer pilot (gloss helmet with ridge and ear cups, bronze mirror visor, moulded mask, collar, harness).
   Still weak: shot 4b shows no missile, domes a bit even, the pilot is still home-made. Next: the 50 %
   card test High Command asked for (same frames, real samples) when it gives a gap.
   Card test done (previews/intercept-card-50.jpg, 6-15 s a frame at 50 %, 128 samples). Round 5: the deck
   read as beige desert dunes, so the clouds are white again (gold sun 1/0.68/0.36 only on lit tops, mild
   horizon tint, pale blue haze, sky-blue fill glow, neutral grade, white-grey slab fog) with 4-scale
   cauliflower lobes (clouds.BILLOWS), previews/intercept-stills-5-white.jpg. Round 6 (the person's notes):
   the deck no longer repeats (swells, mixed-height heads with gaps, build-up regions, clouds._vnoise), and the
   pilot is the real model "Fighter Pilot Character" by SoftNote (CC BY 4.0) from
   <models>/fighter_pilot_character/ (pilot._build_model: scaled 0.29, turned to face +X, cut below 0.9 m,
   textures shrunk to 1K once into a 	ex1024 folder beside it; the shape pilot stays as a fallback),
   `previews/intercept-stills-6-varied.jpg`. High Command approved round 6 for the full render (19 Dec).
   Done on the processor meanwhile: the sound mix (`sound/make_sound.py`), CAPTION.md with every credit,
   the render plan with time estimates (`RENDER.md`, ~4.5 h), `scene.py --seq` (resumable render) and
   `blender/join.py` (frames + sound to MP4, tested). Next: follow `RENDER.md` when High Command gives the card.
   **Full render running (19 Dec):** started 12:26 on the card (worst frames 348/494 at full size: 41-43 s
   with the scene build; in the run, with the scene kept on the card, the first frames take 16-20 s). Expected
   finish about 16:30 (range 15:30-17:30). Frames go to `<renders>/intercept/final/`; rerun the same line to resume.
   **Done 16:13** (3 h 47 min; average per shot 17-32 s, shot 6 the slowest). All 630 frames there; flash check
   passed (ignition and hit lift the average brightness only ~15 of 255; no black frames). Joined with the sound
   mix into the MP4 (24 MB, 37 s on the processor), `previews/intercept-final-frames.jpg`. Sent to the person
   for the final OK. Still weak: shot 4b shows no missile; shots 2 and 4b heavily motion-blurred. The person will
   send a song after the video: check its licence, mix it under the effects (duck 4-6 dB at the hit), credit it.
   **v2 (more energy, the person's notes):** close fly-by with whip-pan camera, spring-driven head turn, turbulence
   on every plane, camera shake (e40ef79d). Full render 20 Dec, paused once for gaming, done 00:59, all 630 frames
   in `<renders>/intercept/final2/`, joined with the sound into `INTERCEPT-final-v2.mp4` and sent to the person.
   **v3 (missile):** shot 4b is a camera strapped to the missile looking ahead toward the C-17, shot 4 swings after
   it; the missile has bands, stencils, wear and a flame (`missile_look.py`). Frames 226-342 re-rendered 20 Dec
   (37 min), the rest reused from v2, in `final3/`, joined into `INTERCEPT-final-v3.mp4`, sent. Still weak: the
   incoming missile is hard to see in shot 5 before the hit. **The person approved v3 (20 Dec): "v3 is good".**
   Left: the song (the person sends it; check its licence, mix under the effects, credit it in CAPTION.md);
   posting only with the person's OK.
2. Expect to tune by eye: light energies (`fx.build`), puff sizes and alpha, the pilot's position under
   the canopy, the insignia size/place, camera framings (`timeline.camera`), the shot 6 camera.
3. Clouds (`clouds.py`, `CLOUDS.md`): deck, shot 6 slab and tower plates are built. No HDRI exists
   above clouds, so none is used. The CC0 cumulus photos are downloaded into `<models>/clouds/`; 3 of 4 are
   used. Without that folder the towers are skipped.
4. Title text is done (`title.py`, checked). The shot 7 cloud-card wipe is not needed: the C-17 sinks into
   the fog over frames 494-508, inside shot 6, so shot 7 only shows its smoke sinking.
5. Worst-frame tests per shot, then the night render when High Command books the card.

## Gotchas
- The glTF importer re-times animation to the scene's fps: the F-22 is imported at 24 fps (`planes._import`).
- The C-17 file is loose triangles: parts can only be cut out with a box (`planes._split_box`).
- Every plane hangs under a `<name>_Rig` empty that carries the flight path; the model roots keep their scale/rotation.
- Puffs face the shot camera (worked out from `timeline.camera`), not the test cameras.
- Work in a separate git worktree (not the shared folder: other chats have unsaved edits there);
  `git pull --rebase` before every push, only your own files, never main.
