# Full render plan (round 6, approved by High Command 19 Dec 2026)

Only when High Command gives the card: no other Blender open, the card idle (the script refuses
otherwise). Full size 1080 x 1920, 30 fps, 630 frames, Cycles on the card (OptiX), 96 samples with
adaptive sampling and the denoiser, motion blur on, PNG frames (a crash loses one frame, not the night).

## Time estimate (from the card test of 18 Dec: 50 % size, 128 samples, 6.2-14.5 s a frame)
Full size has 4 times the pixels; 96 samples instead of 128. Expected about 2.6-3 x the test times.
The new pilot (143k triangles, 1K textures) and the round 5/6 cloud changes add little (same on the processor).

| Order | Shot | Frames | Count | Test frame (50 %) | Expected a frame | Expected total |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 (the hit) | 316-390 | 75 | 13.5 s | ~38 s | ~48 min |
| 2 | 6 (the fall) | 391-510 | 120 | 11-14.5 s | ~36 s | ~72 min |
| 3 | 3 (into the cloud) | 121-180 | 60 | 8.8 s | ~25 s | ~25 min |
| 4 | 4 (the launch) | 226-285 | 60 | 7.0 s | ~20 s | ~20 min |
| 5 | 4b | 286-315 | 30 | 6.3 s | ~18 s | ~9 min |
| 6 | 1 | 1-60 | 60 | 7.2 s | ~20 s | ~20 min |
| 7 | 2 | 61-120 | 60 | 6.2 s | ~18 s | ~18 min |
| 8 | 3b (cockpit) | 181-225 | 45 | 6.4 s | ~18 s | ~14 min |
| 9 | 7 | 511-630 | 120 | 7.7 s | ~22 s | ~44 min |
| | **All** | 1-630 | 630 | | **~26 s** | **~4.5 h** (range 3.5-5.5 h) |

Shots 5 and 6 (fire, fog) go first, as planned, so a problem shows early. Scene build: about 1 minute.

## Steps
1. **Worst-frame check (about 3 min of card):** frames 348 and 494 at full size, to set the real per-frame time.
   If either is over 60 s, use 64 samples (about a third faster); still over: shots 5 and 6 at 75 % size.
2. **The render** (one run; if it stops, run the same line again: finished frames are skipped):
   `blender -b --factory-startup -P jet-intercept/blender/scene.py -- --models <models> --res 1.0 --samples 96 --seq --stills <frames folder> --pick 316-390,391-510,121-180,226-285,286-315,1-60,61-120,181-225,511-630`
   Each frame prints its time and the minutes so far. After 30 frames, check the pace against the table.
3. **Check:** a contact sheet of every 30th frame (pushed to `previews/`, under 400 KB), and the flash
   rule (ignition 258, hit 343: two flashes, 2.8 s apart).
4. **Sound:** `<blender>/5.2/python/bin/python.exe jet-intercept/sound/make_sound.py <sound.wav>`
   (8 s on the processor; 21.0 s, -21.0 LUFS, peaks -2.7 dB).
5. **Join:** `blender -b --factory-startup -P jet-intercept/blender/join.py -- <frames folder> <sound.wav> <out.mp4>`
   (H.264 visually lossless + AAC 256k; about 10 s; it stops if a frame is missing).
6. Close Blender, tell High Command the card is free, and give the person the MP4 for the final OK.

Frames, the wav and the MP4 stay on the PC, never in the repo.
