# Handover: BMW M4 CSL (pieces 1 and 2) in Blender on the PC

Updated 24 Dec 2026. Read `PLAN.md` first. The BMW row in `../MODEL-LIBRARY.md` has the link, licence and
credit (CC BY 4.0, credit needed wherever it is shown).

## Where things stand
- **Piece 1: finished and approved by the person (24 Dec 2026).**
- **Piece 2: finished and approved by the person (24 Dec 2026).** 12 close-ups: wheels, brake, lights, rear, interior,
  whole car.
- **Piece 3 (Unreal) is next, not started.** Ask the person before installing anything or using the graphics card.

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
  in Blender. They must be baked to pictures in piece 3.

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
1. Piece 3: Unreal. Checked 24 Dec: Unreal Engine 5.8.4 is already installed, about 870 GB free on the drive it is on,
   24 GB memory. Put the project on that drive, never in the repo.
2. The race-style edit (`../bmw-mod-edit/`) can start from a copy of `bmw_m4_csl_piece2.blend`; never edit the file itself.

## Rules
- The permission to use the graphics card was for the night of 24 Dec only. Ask again after that.
- Do not change the original model folder. Close only what you opened.
- The repo is public. Never commit the car model, its textures, any .blend containing it, personal details or AI model
  names. `.gitignore` here blocks the usual 3D files, but not loose texture pictures, so check `git status`.
- Git: branch `claude/modest-wright-xuvmkd` only, `git pull --rebase` before every push, no force-push, no PRs.
- The person is a beginner, often on a phone: plain words, short replies, and say honestly what does not look real yet.
