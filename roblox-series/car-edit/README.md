# Car edit (Roblox, black studio)

A ~16 s portrait (1080×1920) cinematic. A blank classic dummy sits on the hood of a black BMW M4 CSL, then walks along the car with one hand on the paint. The floor is a thin layer of standing water, and the edit loops on the low hood shot. The song ("Play Date", slowed + reverb) is added in Instagram, so no audio goes in the repo.

## Files

- `PLAN-car-edit.md`: the plan.
- `CUT-LIST.md`: the 17-shot timeline plus proposed badge and detail inserts.
- `roblox-scripts/`: LocalScripts for StarterPlayerScripts.
  - `CE_Preview`: plays the sit and walk animations, with IK hands and the sit contact solver.
  - `CE_Shots`: the camera timeline.
  - `CE_Water`: footstep ripples, droplets, wet spots and the dummy's floor reflection.
- `blender/prep_bmw.py`: prepares the BMW for Roblox. It scales the car to 4.80 m and removes hidden objects. It also welds the mesh and smooths it by angle, which fixes the "pixel squares" on the paint. Then it splits the car into pieces under 20k triangles and exports GLBs.
- `backup/`: plain-Lua backups of the keyframes and the scene setup (lights, wet floor, fit points, asset ids).
- `make_sheet.ps1`: builds the numbered contact sheets in `../previews/`.

## Previews (`../previews/`)

- `bmw_hq_sit_walk.jpg`, `bmw_hq_details.jpg`: full-quality stills on the BMW.
- `bmw_hq_badges.jpg`: badge close-ups that work.
- `bmw_hq_badges_blank.jpg`: badges that have no artwork and need decals.
- `bmw_smooth_before_after.jpg`: the paint before and after the smooth fix, with the red roof streaks removed.
- `bmw_fix2_badges.jpg`, `bmw_fix2_car_walk.jpg`: in-Studio BMW roundels (no uploads), coloured M stripes, smooth side panels, the low rear light, and the walk hand resting on the door at waist height.
- `bmw_fix3_m4csl_letters.jpg`: the model's own solid M4 CSL letters, recoloured silver.
- `bmw_fix4_walk.jpg`: final walk. The hand stays on the door at waist height for the whole walk; the walk 3 and 4 cameras are reframed.
- `bmw_shotlist_v3.jpg`: the full 18-shot list (16 s, loops on the low hood shot) with badge inserts; see `car-edit/CUT-LIST.md`.
- `bmw_hero_full.jpg`: shot 1 as one full 1080x1920 frame at max graphics. Studio rendered it as 4 overlapping strips (vertical FOV 14, camera pitched about its own centre), rebuilt exactly with `car-edit/tools/stitch_hero.py`.
- Older sheets (`sit_sheet*`, `walk_sheet*`, `shots_sheet*`) are from the test car.

## Credits

This work is based on "BMW M4csl" (https://sketchfab.com/3d-models/bmw-m4csl-b53782a00cc240a191d5d7d005af1423) by Mpgs Studios (https://sketchfab.com/mpgs.studio), licensed under CC-BY-4.0. It was modified: rescaled, hidden parts removed, re-shaded and split for Roblox.
