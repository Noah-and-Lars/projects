# POV: it's 3 AM and you need the microwave (POV series)

**Dropped by the person on 19 Dec 2026** (stopped at draft 2, never approved or posted; nothing in `instagram-ready/`).

A 23.6 s vertical video (1080x1920, 30 fps) seen through your own eyes. Copied from `pov-1-hour-sleep/` (look, hands,
subtitles, pacing) and built on the house from `pov-noise-downstairs/` (bedroom, stairs, night kitchen), with a new
upstairs hallway, a microwave and a blocky parent. Funny and relatable, no horror. Strictly first person: your face is
never shown (no mirrors; the microwave's door glass is a dark tint with nothing reflected in it).

## Story

| Time | What you see | Words on screen |
| --- | --- | --- |
| 0-1 s | Dark bedroom, lying in bed, hands on your tummy, the view already moving; the stomach growls | Title "POV: it's 3 AM and you're STARVING", GRRRUMBLE |
| 1-2.9 s | Tiptoeing down the moonlit upstairs hallway; two creaks, you freeze, glance at the parents' door | creak, creak / "Shhh… nobody wake up." |
| 2.9-6 s | Down the stairs; three creaks, each louder, a freeze at each | CREAK, CREAK!, CREEEAK!! / "I am a ninja." "I am the wind." |
| 6-10 s | The microwave (clock 3:02): door open, the plate of pizza in, door shut, 1, 0, 0, START; the finger hovers over STOP | "Leftover pizza. One minute." "Stop it BEFORE it beeps." |
| 10-16 s | The hum, the plate turning; jump cuts closer and closer as the timer skips 0:58, 0:41, 0:22, 0:09, 0:04 (11-13.5 s: the small "FOLLOW FOR MORE" tag, top-left) | HMMMMMMM / "Why is it SO LOUD?!" "Shhh… shhh… SHHH…" "Ready… ready…" |
| 16.1-19 s | At 0:03 you lunge for STOP; the display hits End and BEEPs at 16.8 s, your finger lands one frame later; two more jabs, two more BEEPs; you grab the plate | BEEP! BEEP! BEEP!! / "No no no no no…" |
| 19-22.9 s | You whip round to the doorway: three lights click on upstairs, footsteps, a parent in a dressing gown at the top of the stairs | click, click, CLICK, thump / "WHO'S UP?!" (21.85 s) |
| 22.9-23.6 s | Frozen, holding the plate; then a hard cut straight back to frame 0 (the loop) | "WHO'S UP?!" stays on |

Draft 2 (High Command, 18 Dec 2026): the "WHAT WOULD YOU DO?" end card and the bedroom tail were cut, because posted POVs
lost nearly every viewer during the end card. The video now ends 1.75 s after the punchline; the question goes in the
caption and the pinned comment.

## Rules kept

- Words stay out of the right 12% (x > 950) and the bottom 18% (y > 1574): `node tools/render.js safe` checks every word box in every frame.
- No full-screen flashes at all (the beeps are sound only): `node tools/check.js` counts them.
- Sound effects only, all synthesised (`tools/sound.js`), no music: the song is added in Instagram. Levelled to about -21 LUFS.
  The voice is a simple formant synthesiser (no recording), muffled as if from upstairs; the subtitle carries the words.
- Plain blocky face for the parent (eyes, brows, a mouth line, a small cube nose).

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, subtitles, sound words, the follow tag, the prompt, steps, creaks, key presses, the countdown and jump cuts, the beeps, the lights upstairs, sound cues. |
| `src/flat.js` | The bedroom; the kitchen with the microwave (hinged door, keys, turntable, light inside that casts shadows), the pizza box, the plate; the stairs and the upstairs hallway (moonlit window, doors, three ceiling lamps); the parent. |
| `src/hands.js` | Arms and hands (two-bone arm, finger curls). |
| `src/shots.js` | What happens at time t: camera, hands (door handle, keys, hovering, the plate), the door angle, the parent. |
| `src/stage.js` | Puts a shot onto the 3D world; draws the microwave's seven-bar display. |
| `src/frame.js` | One frame: render, soft glow, dark corners, title, sound words, subtitles, follow tag, prompt. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`, `sound`, `safe`. |
| `tools/sound.js` | All sound effects; writes `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py`, `tools/sheet.py` | Format, loudness, flashes; flicker; contact sheets. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 7 minutes)
    node tools/render.js safe && node tools/check.js && python3 tools/flicker.py

Font: Inter (SIL Open Font License 1.1), in `assets/`. Emoji drawn with the system's Noto Color Emoji.
