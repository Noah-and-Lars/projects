# POV: you only slept 1 hour a night (POV series #2)

A ~26 s vertical video (1080x1920, 30 fps) seen through your own eyes in a small, cosy flat. You decide one
hour of sleep is enough, then live through a week of it: coffee after coffee on day 1, cereal in the fridge
on day 3, a microsleep at the bathroom mirror on day 5, a desk lamp that waves at you on day 7, and finally
face-first into the pillow. Ends on black with "Adults need about 7-9 hours." and "How many do YOU get?".

Funny, not scary. Not medical advice: the facts on screen are general, commonly cited findings (sources below).

## Style

Soft, warm, blocky low-poly 3D (three.js), first person. Flat-shaded bevelled blocks (`RoundedBoxGeometry`),
friendly colours, warm lights with real shadows, a light soft glow over the picture. Your arms are hoodie
sleeves with bare blocky hands. Strictly first person: your face is never shown, so the bathroom mirror is
steamed up (a "zzz" smiley drawn in the fog) instead of reflecting. (A first version had a real reflection
with a blocky face; the person asked for no face.) Tiredness is shown on screen: colours drift, edges blur and the
corners darken more each day, eyelids close from the top and bottom for microsleeps, and a day counter with
a draining battery sits top left. Words stay out of the right ~12% and the bottom ~18% (Instagram's buttons
and caption).

## Story

| Time | Scene | Subtitle |
| --- | --- | --- |
| 0-2 s | 3:00 AM, eyes snap open, alarm ringing on the phone in your hand. Title. | One hour is enough. I'll be fine. |
| 2-6 s | Day 1: three coffees in four seconds (grab mug, press, pour, drink, put down). | Honestly? I feel amazing. |
| 6-11 s | Day 3: open the fridge, put the cereal on the shelf, stare at it. Fact card. | …why is the cereal in here? |
| 11-16 s | Day 5: brushing teeth at the steamed-up mirror, eyelids slowly close, black, you wake up sitting on the edge of the bath holding the rubber duck (the clock has jumped 17 minutes). | Wait… when did I sit down? |
| 16-20.7 s | Day 7: the desk lamp turns, looks at you and waves; walls wobble, colours go strange; you wave back. Fact card. | Did that lamp just… wave at me? |
| 20.7-22.8 s | You turn and drop face-first into the pillow, eyelids close. | Just… five… more… minutes… |
| 22.8-26 s | Black: "Adults need about 7-9 hours." then "How many do YOU get?" with an arrow. Loops to the eyes opening. | |

## Facts on screen and their sources

| On screen | Based on |
| --- | --- |
| About 24 hours without sleep can slow your reactions as much as being drunk. | Dawson & Reid (1997), *Nature* 388: 235 — after 24 h awake, performance was about the same as at a blood alcohol level of 0.10%. Williamson & Feyer (2000), *Occupational and Environmental Medicine* 57: 649-655 — 17-19 h awake was like 0.05%. Also cited by the US CDC on drowsy driving. |
| After a few days with almost no sleep, people can start seeing things that aren't there. | Waters et al. (2018), *Frontiers in Psychiatry* 9: 303 — a review of sleep-loss studies: visual distortions and hallucinations become common after about 2-3 days without sleep. |
| Adults need about 7-9 hours. | US National Sleep Foundation recommendation for adults 18-64 (Hirshkowitz et al. 2015, *Sleep Health*); the American Academy of Sleep Medicine says 7 or more hours (Watson et al. 2015). |

Microsleeps (a few seconds of sleep you don't notice) are a well-known effect of sleep loss. Everything else
in the video (times on the clock, the waving lamp) is made up for fun.

## Sound (no voice)

`tools/music.js` makes everything from maths (no samples): a bouncy marimba tune (C, G, Am, F) with bass, light
drums and offbeat chords that starts when the alarm is stopped at 128 BPM and slows each day (112, 98, 86),
wobbling more in pitch as you get tired; it fades out while the eyes close, comes back with the jolt, and
melts like a stopping tape as you fall into the pillow. Then quiet, a heartbeat and two soft chimes on the
end lines. Effects: phone alarm and buzz, tap, button clicks, the coffee machine pouring, slurps, clinks,
the fridge seal and hum, the cereal box, toothbrushing, a "boing" on waking, the lamp blip and creaks, the
pillow thump, small swishes on the cuts.
`out/music.wav` is levelled to about -12 LUFS (peak under -1 dBFS, measured on the finished mp4);
`out/sfx.wav` (effects only, for posting with a trending song) to about -20 LUFS.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, subtitles, fact cards, end lines, eyelid keys, coffee cycles, sound cues. |
| `src/geo.js` | Building blocks: flat-shaded materials, bevelled blocks, cylinders, painted canvas textures, wall panels. |
| `src/flat.js` | The three rooms (bedroom, kitchen, bathroom), each far apart with its own lights; the waving lamp, the fridge with its door, the coffee machine, the steamed-up mirror. (`self()` is the unused face model from the first version; it is never shown.) |
| `src/hands.js` | Hoodie arms and bare hands (two-bone arm, finger curls), and the things you hold: phone (live alarm screen), mug, cereal box, toothbrush, rubber duck; legs for sitting. |
| `src/shots.js` | What happens at time t: camera (your head, with natural sway that grows with tiredness), each hand's target, where props are, lamp pose, fridge door, lights, and the tiredness effects. Hands follow props through "grips". |
| `src/stage.js` | Puts a shot state onto the 3D world; draws the phone screen. |
| `src/frame.js` | One frame: 3D render, colour drift, wobble, soft glow, blurry edges, dark corners, eyelids, then the title, day counter, fact cards, subtitles, end card. |
| `src/stills.js` | Checkpoint stills (`npm run stills`), including three "set" views from a corner of each room. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final` (muxes `out/music.wav` into `out/final.mp4` and `out/sfx.wav` into `out/final-no-music.mp4`). |
| `tools/music.js` | The tune and all the effects; writes `out/music.wav` and `out/sfx.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker on layered flat things. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/render.js at 9 12.8  # any moments
    node tools/music.js             # out/music.wav and out/sfx.wav
    node tools/render.js final      # out/final.mp4 and out/final-no-music.mp4 (about 6 minutes)
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`.
