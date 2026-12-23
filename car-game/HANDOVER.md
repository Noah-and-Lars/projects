# Handover: piece 1 (BMW in Blender) moves to a local chat

Written 23 Dec 2026 by the cloud build chat. Read `PLAN.md` first, then this. The BMW row in `../MODEL-LIBRARY.md` has
the link, licence and credit. Where `START-PROMPT.md` says "cloud only" or "do not use the PC", this note replaces it.

## Where things stand
- **Step 1 is done:** the studio scene is `blender/studio.py`. It builds the floor, lights, sky, cameras and a stand-in
  car shape, and it has the render function. Import it and reuse `build_studio`, `camera`, `material` and `render`.
- **Step 2 is done:** the person says the car is on the PC in its models folder (subfolder bmw_m4_csl). The cloud chat has never
  seen it, so nothing about its contents is checked. Look at what is there first.
- **Steps 3 to 6 are next** (see `PLAN.md`): check the model, separate the parts, redo the materials, send 3 pictures.
  Then stop for the person's approval. Do not start piece 2.

## Show the work in a Blender window
The person has Blender on the PC and wants to watch: **open it in a normal window, do not run it in the background**
(no `-b`). Other notes in this repo mention Blender 5.2; check the version that is installed.
- Start it with `blender --factory-startup --python SCRIPT -- OPTIONS`, and leave the window open on the car.
- Set the view to Material Preview and frame the car, so there is something to see.
- `render()` in `studio.py` freezes the window until the picture is done. For a picture the person wants to watch, use
  `bpy.ops.render.render("INVOKE_DEFAULT", write_still=True)` with the same settings, which shows it building up.
- Save the .blend after each step, outside the repo, so a closed window loses nothing.
- None of this window use has been tested: the cloud machine has no screen.

## Studio notes
- Metres; the car sits at the origin on z=0 with its nose towards -Y. Turn and scale the BMW to match. The stand-in is
  4.794 m long, 1.918 m wide and 1.386 m high with a 2.857 m wheelbase: approximate, so check the real M4 CSL figures.
- Lights: wide overhead fill, long thin overhead strip (for crisp lines along the paint), left and right strips, front
  light, and a rim light behind and above. They were only judged on the stand-in, so expect to tune them on the BMW.
- The floor is slightly glossy (roughness 0.2). `previews/studio-test.jpg` is from before the strip and rim lights.
- The sky file is not in the repo: Poly Haven "Studio Small 08" (CC0),
  https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/studio_small_08_2k.hdr
- Cloud times on 4 CPU cores, stand-in only, 1280x720: 36 s at 32 samples, 57 s at 64.
- `blender --factory-startup --python studio.py -- --hdri FILE --out test.jpg --gpu` is meant for the PC. The script
  was tested in the cloud with `bpy` 5.3.1 on the CPU. **Not tested:** `--gpu`, and the PC's Blender 5.2.

## Rules
- Ask the person before using the graphics card, in case another chat is rendering. Close only what you opened.
- Do not change the original model folder. Work on a copy outside the repo.
- The repo is public. Never commit the car model, its textures, any .blend containing it, personal details or AI model
  names. `.gitignore` here blocks the usual 3D files, but not loose texture pictures, so check `git status`.
- BMW pictures: High Command said small JPGs (under about 300 KB) may go in `previews/`. The person has not confirmed
  that, so ask them first.
- Git: branch `claude/modest-wright-xuvmkd` only, `git pull --rebase` before every push, no force-push, no PRs.
- The person is a beginner, often on a phone: plain words, short replies, and say honestly what does not look real yet.
  Usage is limited: work lean, no sub-agents.
