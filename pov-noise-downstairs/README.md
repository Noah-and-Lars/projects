# POV: you're home alone and you hear a noise downstairs (POV series #3)

**Dropped by the person on 19 Dec 2026** (not posted). Work saved as it stood: draft 2, 20.7 s, no end card.

A 20.7 s vertical video (1080x1920, 30 fps) seen through your own eyes, built on `pov-1-hour-sleep/` (same soft
blocky low-poly 3D, hands, phone, subtitles and pacing). Tense but funny, not horror: no gore, no jump-scare
flashes. Strictly first person: your face is never shown (no mirrors or reflections in any shot).

## Story

| Time | What you see | Subtitle |
| --- | --- | --- |
| 0-1 s | Dark bedroom at night, the head jolts on a THUD; title "POV: you're home alone and you hear a NOISE DOWNSTAIRS" | [ THUD ] |
| 1-6 s | Frozen in bed, heartbeat. The phone comes up: 2:47 AM, "Home alone till 11 PM tomorrow! Pizza's in the fridge". A creak downstairs. You tap the torch button. | Home alone till 11 PM tomorrow. / [ creeeak ] / …so who is downstairs? |
| 6-9 s | Torch on. Out of bed, the tennis racket off the drawers, the door creaks open. | Okay. I'm armed. |
| 9-15 s | (9.2-11.4 s, 44-55% of the length: a small "FOLLOW FOR MORE" tag slides in top-left, the series' standing rule.) Down the stairs (12 steps, a creak on each). The kitchen light flickers through the opening at the bottom. | [ creak ] x3 / Why is EVERY step so loud?! / Hello? I have a racket. |
| 15-18 s | The fridge door stands open; a huge shadow moves on the kitchen wall; a pan slides off the worktop: CLANG. | [ CLANG ] / On three. One… two… |
| 18-20.7 s | You jump round the fridge door, racket high: Biscuit the cat, on the worktop, chewing your pizza, staring at you; a slow blink, then it chews on. Cut straight back to the THUD (the loop). | …BISCUIT?! / That was MY pizza. |

No end card: on the posted POVs nearly everyone left during the last ~5 s card, so the video ends ~2.7 s after the
reveal and the question ("What would you have grabbed?") is in the caption and the pinned comment.

The big shadow is real: a spot light inside the fridge throws the cat's shadow across the kitchen onto the left wall.

## Rules kept

- Words stay out of the right 12% (x > 950) and the bottom 18% (y > 1574): `node tools/render.js safe` checks
  every word box in every frame.
- At most 3 full-screen flashes a second: `node tools/check.js` measures it (the draft has none).
- Sound effects only, all synthesised (`tools/sound.js`), no music: the song is added in Instagram. The track is
  levelled to about -21 LUFS so the song sits on top; true peak about -7.6 dBFS, no clipping.
- The loop is a hard cut from the cat back to frame 0 (the THUD); frame 0 starts the head jolt from rest.
- Sound checked by measurement, not by ear: each effect's start lands within 0.03 s of its cue (the creaks swell in
  over about 0.1-0.2 s); loudest are the thud, the clang and the reveal's record-scratch (about -14 dB), then the
  cat's "mrrp" (-16 dB). The cat's bites land exactly when its jaw closes.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, subtitles, the prompt, blinks, stair steps, sound cues, the light flicker. |
| `src/flat.js` | The bedroom (door that opens, racket on the drawers), the stairwell and the night kitchen (open fridge with its light, pendant lamp), the cat, the pizza box, the pan. |
| `src/hands.js` | Arms and hands; the phone (screen and torch light with a visible beam) and the tennis racket. |
| `src/shots.js` | What happens at time t: camera path, hands, torch aim, the cat's chewing / staring / blinking, the pan falling. |
| `src/stage.js` | Puts a shot onto the 3D world; draws the phone screen (lock screen, torch button, torch on). |
| `src/frame.js` | One frame: render, soft glow, dark corners, blinks, title, subtitles, the comment prompt. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`, `sound`, `safe`. |
| `tools/sound.js` | All sound effects; writes `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 8 minutes)
    node tools/render.js safe && node tools/check.js && python3 tools/flicker.py

Font: Inter (SIL Open Font License 1.1), in `assets/`. Emoji drawn with the system's Noto Color Emoji.
