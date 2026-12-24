# Handover: BMW M4 CSL in Blender (pieces 1 and 2) and in Unreal (piece 3) on the PC

Updated 24 Dec 2026. Read `PLAN.md` first. The BMW row in `../MODEL-LIBRARY.md` has the link, licence and
credit (CC BY 4.0, credit needed wherever it is shown).

## Where things stand
- **Piece 1: finished and approved by the person (24 Dec 2026).**
- **Piece 2: finished and approved by the person (24 Dec 2026).** 12 close-ups: wheels, brake, lights, rear, interior,
  whole car.
- **Piece 3 (Unreal): finished and approved by the person (24 Dec 2026).** See "Piece 3" below.
- **Piece 4 (driving): first version built 24 Dec 2026. The person is test-driving it; expect rounds of changes.**
  See "Piece 4" below. **Do not start piece 5** (track) before they approve it.

## Files (on the PC, outside the repo, in the `car-game` work folder next to the model)
- `bmw_m4_csl_piece1.blend`: piece 1 only. `bmw_m4_csl_piece2.blend`: everything. Pictures are packed inside.
- `bmw_step3/4/5...blend` and `..._studio.blend`: older stages, only for going back.
- `pictures/` (piece 1), `pictures/piece2/` (piece 2), `checks/` (test pictures), `textures/` (drawn by the scripts).
- The original model folder is unchanged (compared file by file with the copy).

## The car
- Size: 4.796 m long, 1.88 m wide without mirrors, 1.40 m high, wheelbase 2.836 m. Close to the real car, not rescaled.
- Nose towards -Y, left side = +X, wheels on z=0. Everything hangs on the empty `BMW_M4_CSL`.
- Turning points (empties, all tested by turning them): `Hub_FL/FR` steer (Z), `Wheel_FL/FR/RL/RR` roll (X; calipers stay
  still), `Door_L/R` open (Z), `SteeringWheel` turns (its own Z).
- Piece 2 has 1.35 million triangles in about 450 objects. Unreal needs fewer objects and simpler versions.
- Not made for Unreal yet: rounded edges (a Cycles-only effect), carbon, leather, rubber and disc patterns are calculated
  in Blender. For piece 3 they were turned into repeating pictures.

## Piece 3: the car in Unreal
- Project `CarGame` in the `Unreal Projects` folder on the second drive (Unreal 5.8.4, no C++). Level `/Game/Studio/L_Studio`, car
  `/Game/BMW/BP_BMW`, materials `/Game/BMW/Materials` (same names and numbers as in Blender, on a few `MM_` base ones).
- The car went in from `bmw_m4_csl_unreal.blend`, a copy. 418 parts became 16 pieces, no triangles removed (Nanite).
  Nose = +X, right = +Y, centimetres. `Hub_*` steer (yaw), `Wheel_*` roll (pitch), `Door_L/R` open (yaw 62 / -62),
  `SteeringWheel` turns on its own Z. Tested: each moves alone and returns to its place.
- Speed: about 43 pictures per second in the editor at 2742x1270, car standing in the studio, nothing else in the scene.
  Not measured at 1920x1080, in a packaged game, or while driving. The studio settings are high; lower them for the track.
- **Mistake found in piece 2:** the door sills (`Int_Sill1`, `Int_Sill-1`) stuck out 1.8 cm through the doors. Fixed in the
  Unreal copy only; `bmw_m4_csl_piece2.blend` still has it.
- Different from Blender: the paint looks darker and more contrasty from some angles, thin bright edges sparkle a little,
  the cabin is slightly brighter, the headlight strips are paler. The rounded-edge effect was not carried over.
- Not done: collision, suspension, simpler versions for far away, moving screens and needles, lights that switch.
- Lessons: lacquer materials only reflect sharply in the lacquer, so parts without it use `MM_Plain`. Lights show on glass only
  with `r.Translucent.UsesRectLights=1`. Blender and Unreal together fill the 24 GB memory and Unreal froze once: close
  Blender first. Scripts save as they go.
- Scripts in `unreal/` (`u_` run in Blender, `e_` in Unreal; `CARGAME_DIR` = work folder). Order: `u_export`, `u_textures`,
  `u_stage`, then `e_import`, `e_masters`, `e_instances`, `e_car`, `e_fallback`, `e_stage`, `e_tune`. `e_pose`, `e_shot` and
  `e_speed` are for testing. Path-free copies, only checked for typing errors; `u_stage` was put together afterwards and
  has not been run in this form.

## Piece 4: driving
- Start: `Drive BMW.bat` in the work folder. Level `/Game/Drive/L_Drive`: 2 x 2 km of flat asphalt, strip, circles, cones,
  barrier. The hills are placeholders.
- The project now has C++ (module `CarGame`). `CarSim.h` is the whole physics, without any Unreal code: 1000 steps a second,
  suspension, tyres, engine, clutch, 8 gears, locking differential, ABS, traction and stability control. `BmwCar.cpp` does
  keys, cameras, collisions, smoke, skid marks and dials, and moves the pieces of `BP_BMW`. Unreal's own vehicle system is
  not used.
- Test the physics alone with `drive_test/test.cpp` (seconds, no Unreal). Results against magazine tests of the real car:
  0-100 3.72 s (3.7), 0-200 10.34 s (10.3), 0-250 16.98 s (17.0), 100-0 31.2 m (31.1), 200-0 115 m (118).
  Cornering is 1.12 g; no source found, 1.18 was our guess. Also not confirmed by a source: torque curve, drag, springs,
  tyre shape, balance, the 307 km/h limit. Gear ratios are from a listing of the car.
- Clutch (the person's wish): Shift opens it, the engine revs freely, letting go kicks the wheels loose. T = drift mode.
- Tested in the game: simulated key presses (not R, G, Q, H, Esc or the mouse), a sprint, a 14 s drift, the barrier, the
  cones. **A controller is supported in code but was never tried. How it feels is for the person to say.**
- Speed: 64 to 70 pictures a second at a true 1920x1080, slowest moments about 51 (24 Dec, after round 2). Earlier hidden
  tests really drew at 888x500: always add `-ForceRes`, and check the `# picture` line in the log.
- The game can drive itself for checks: `-AutoDrive=sprint|drift|crash|cones|keys` writes a log and pictures to
  `Saved/AutoDrive`. Always add `-RenderOffscreen -unattended`: the person was gaming and got crash windows from tests.
- Lessons: Unreal crashes when a script rebuilds a material the C++ code refers to (`M_Smoke`, `M_SkidMark`): use a new
  name. The live link must not run in `-game`. Close the editor before building. Tapping Shift five times opens Windows'
  Sticky Keys question.
- Round 1, from the person ("the tire goes blurry", "at kinda high speeds the car rubber bands a bit", "overall its feeling
  pretty good"): motion blur is off (it smeared the spinning wheels); the chase camera moved up to 1.2 m with every pull and
  brake, now about 40 cm and slowly; the car moves by smoothed picture times. They said: "its fixed".
- Round 2 ("the whole car lost pixels on import i think"): nothing was lost on import. Unreal drew below the window's size and
  guessed the rest, so moving parts turned into blocks. `Sharpen()` in `BmwCar.cpp` now draws larger than the window (146 % at
  full HD, less in bigger windows), with simpler edge smoothing, and softer indirect light and shadows to pay for it.
- With `-ExecCmds`, put the commands in quotes: without them Unreal reads only the first word and the setting is not applied.
- Missing: sound, needles that move, damage, kerb and grass grip, other cars, menus.

## Decisions made for the person (they were asleep and asked for this)
1. Paint: satin grey, like the CSL's launch colour, with carbon parts and the model's red accents. Easy to change.
2. The front right brake caliper was on the wrong side of the wheel in the download: replaced by a mirror of the left.
3. The BMW badges were blank in the download: redrawn. The project is private; remove all badges if it is ever released.
4. The empty front number plate is hidden so the grille shows. The rear plate says "M4 CSL".
5. Tyres have Michelin Pilot Sport Cup 2 R lettering, and discs look like carbon-ceramic.
6. The old interior was very simple, so it was replaced: dashboard, screens, console, steering wheel, carbon bucket seats,
   door panels, pedals, belts, sills. Built by eye from general knowledge, not measured from a real car.
7. No rear seats, like the real CSL: a carpeted shelf instead. The red cross brace is our own extra, not a CSL part.
8. The processor made piece 1's pictures; the graphics card made piece 2's after the person allowed it for the night.
9. The Poly Haven sky was not downloaded; the studio lights were enough.
10. BMW pictures were NOT put in `previews/`: the repo is public and the person has not said yes to that.

## What does not look real yet
- The floor of the cabin sits higher than in the real car, and the inner window pillars are blocky (from the download).
- Screens are drawings, buttons have no icons, the pedals are plain blocks.
- Paint has no metal flakes, and there is no dust or wear anywhere. The studio is dark and simple.
- Exhaust pipes are plain inside. The engine bay and boot are not modelled.

## Scripts (`blender/bmw/`)
Set the environment variable `CARGAME_DIR` to the work folder. `live.py` keeps a normal Blender window open and runs any
`.py` file dropped in its `jobs` folder; all jobs share the same variables.
- Piece 1: `step3_check`, `step3_fix`, `step4_parts`, `step4b`, `step5_materials`, `step6_studio`, `tune`.
- Piece 2: `p2_common`, `p2_wheels`, `p2_wheels2`, `p2_rim_fix`, `p2_lights`, `p2_build`, `p2_extra`, `p2_dash`,
  `p2_console`, `p2_wheel_in`, `p2_seats`, `p2_doors`, `p2_int_fix`. `views.py` makes the close-up pictures.
- The `.ps1` files draw the badge, tyre, plate and screen pictures.
- These are copies with the paths taken out. They were run step by step during the night, **not once from start to end**.
  To change something, open `bmw_m4_csl_piece2.blend` instead of building it again.
- Times: 1920x1080 takes about 2 minutes on the processor, 15 to 23 seconds on the graphics card.

## Next
1. The person says how the driving feels; adjust `Params` in `CarSim.h`. Checked 24 Dec: Unreal Engine 5.8.4 is already installed, about 870 GB free on the drive it is on,
   24 GB memory. Put the project on that drive, never in the repo.
2. The race-style edit (`../bmw-mod-edit/`) can start from a copy of `bmw_m4_csl_piece2.blend`; never edit the file itself.

## Rules
- The graphics card: allowed for the night of 24 Dec and again for piece 3. It was also allowed for
  piece 4. Ask again for piece 5.
- Do not change the original model folder. Close only what you opened.
- The repo is public. Never commit the car model, its textures, any .blend containing it, personal details or AI model
  names. `.gitignore` here blocks the usual 3D files, but not loose texture pictures, so check `git status`.
- Git: branch `claude/modest-wright-xuvmkd` only, `git pull --rebase` before every push, no force-push, no PRs.
- The person is a beginner, often on a phone: plain words, short replies, and say honestly what does not look real yet.
