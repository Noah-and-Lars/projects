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
  The hit is at frame 343 (4-frame hold), ignition at frame 258. The C-17 goes into the deck from frame 494.
- Effects (`fx.py`): camera-facing puffs rebuilt each frame by a frame handler: missile flame and
  white trail, the fireball, the engine fire and black smoke to the end, 10 burning debris chunks,
  three keyed lights (ignition flash, hit flash, engine fire glow), the shot-3 cloud volume.
- **Nothing has been rendered yet** (the car, then the rocket have the card). Everything above is checked
  with numbers only (`check.py`-style runs: missile reaches the engine on the hit frame, cameras see their subjects).

## Next steps
1. First card gap (High Command arranges it): the 8 test stills, then a few `--pick` frames per shot
   (e.g. `--pick 40,90,150,200,250,300,345,370,450,560 --res 0.4 --samples 32`). Make a preview sheet
   (JPG under 400 KB, max 1600 px wide) in `previews/` and push with a two-line status.
2. Expect to tune by eye: light energies (`fx.build`), puff sizes and alpha, the pilot's position under
   the canopy, the insignia size/place, camera framings (`timeline.camera`), the shot 6 camera.
3. Clouds (`clouds.py`, `CLOUDS.md`): deck, shot 6 slab and tower plates are built. No HDRI exists
   above clouds, so none is used. The CC0 cumulus photos are downloaded into `<models>/clouds/`; 3 of 4 are
   used. Without that folder the towers are skipped.
4. Title text is done (`title.py`, checked). The shot 7 cloud-card wipe is probably not needed: the C-17 enters
   the deck at frame 494, inside shot 6, so shot 7 only shows its smoke sinking. Decide at the stills.
5. Worst-frame tests per shot, then the night render when High Command books the card.

## Gotchas
- The glTF importer re-times animation to the scene's fps: the F-22 is imported at 24 fps (`planes._import`).
- The C-17 file is loose triangles: parts can only be cut out with a box (`planes._split_box`).
- Every plane hangs under a `<name>_Rig` empty that carries the flight path; the model roots keep their scale/rotation.
- Puffs face the shot camera (worked out from `timeline.camera`), not the test cameras.
- Work in a separate git worktree (not the shared folder: other chats have unsaved edits there);
  `git pull --rebase` before every push, only your own files, never main.
