# POV: you never go outside for a year (POV series)

A 20 s vertical video (1080x1920, 30 fps), first person, in the series' soft blocky 3D style (copied from
`pov-energy-drinks/`). You shut the curtains on a sunny day and stay in your studio flat for a year: deliveries
pile up, the light is only the cool blue of screens, your skin goes pale, the room closes in. On day 365 you open
the front door and the daylight is so bright the picture slowly fades to white. **Health content: not a challenge,
not medical advice** ("Not medical advice. Don't try this." goes in the caption).

## Story

| Time | Scene | On screen |
| --- | --- | --- |
| 0-2.2 s | Starts white (the loop), fades into a sunny window; your hands pull the curtains shut and the light goes cool blue. | Title "POV: you never go OUTSIDE for a year" (0-1.6 s); counter "DAY 1 / Daylight seen: 0 h" |
| 2.2-5.2 s | Time-lapse: delivery boxes thud down by the front door one after another, counter races to DAY 30. | ">> FAST"; "Everything gets delivered. Why go out?" |
| 5.2-9.2 s | DAY 90, 3:40 AM at the desk, typing, lit only by the monitor. | Card: body clock runs ~24 h 10 min; morning daylight resets it; without it sleep drifts later. "Wait… is it day or night?" |
| 9.2-13 s | DAY 180: you look at your pale, thinner arm over a floor of boxes. | "FOLLOW FOR MORE" 10.0-12.6 s (50%); card: sunlight is your main source of vitamin D; too little: weaker bones and muscles |
| 13-16.2 s | DAY 364: sitting on the bed; boxes tower to the ceiling, the view narrows (the room feels smaller), a heavy blink. | THE SHOCKING PART: "300x / Sunlight can be up to 300x brighter than your room" (13.55 s); "I feel so low. I need to go out." |
| 16.2-20 s | DAY 365: hand on the door handle, the door swings open (17.0 s, the punchline), light floods in, your other hand shields your eyes, a slow fade to white (17.5-19.3 s), then white until the loop. | Counter "Daylight: FINALLY"; "AAH! Too bright!" |

No end card: the video ends ~2 s after the punchline, on white, and frame 0 is white too, so the loop joins. The
question ("Could you last a year inside? 👇") goes in the caption and the pinned comment.

Fresh look against the earlier POVs: one cramped studio flat instead of the bright flat, a navy / screen-blue
palette with cardboard brown, dark fact cards with a sky-blue (and, for the shock, yellow) accent, and a payoff that
is a sensation (light), not a list or a warning.

**Approved on the first draft (19 Dec 2026).** Caption and pinned comment: `CAPTION.md`.

## Research (checked before building)

All on-screen numbers are typical, rounded figures.

| Claim on screen | Verdict | Source |
| --- | --- | --- |
| Body clock runs ~24 h 10 min | Measured average 24.18 h (24 h 11 min) in a controlled lab study. Later work argues it may be even closer to 24 h, so "~" is kept. | Czeisler et al. 1999, Science (pubmed 10381883); Harvard Gazette 1999 |
| Morning daylight resets it; without it, sleep drifts later | Standard circadian science: light is the main cue that keeps the clock on 24 h; free-running clocks drift. Said as "drifts later", no number. | same |
| Sunlight is your main source of vitamin D | Yes (UK and US patient sources say sunlight is the main source; food and supplements are the others). The "80-90%" figure often quoted could not be traced to a source, so it is not used. | patient.info "Vitamin D deficiency"; Merck Manual (housebound people at risk) |
| Too little vitamin D: weaker bones and muscles | Yes: deficiency causes soft, weak bones (osteomalacia) and muscle weakness. Very low movement also costs bone and muscle (bed-rest studies: ~1% bone a month at the hip and heel), but bed rest is more extreme than staying in, so no number is shown. | patient.info; Merck Manual; NASA bed rest study (pubmed 9044223) |
| Sunlight can be up to 300x brighter than your room (sunny day ~100,000 lux vs room ~300 lux) | 100,000 lux in summer sun vs ~300 lux indoors away from a window = ~330x; rounded down to "up to 300x". An overcast day is only ~1,000-5,000 lux, hence "up to" and "sunny day". | Wikipedia "Lux" / "Daylight"; IES VE illuminance examples |
| "I feel so low" | Less daylight is linked to low mood (seasonal affective disorder). Kept as a subtitle feeling, not a claim with a number. | NHS "Seasonal affective disorder" (general knowledge, not on screen as a fact) |
| Eyesight | Time outdoors lowers the chance of becoming short-sighted, but the evidence is mainly in children, so it is **not** on screen. | Reviews of outdoor time and myopia in children |

"Daylight seen: 0 h" and the time-lapse box count are story, not statistics.

## Style

Soft blocky low-poly 3D (three.js), first person, the same hands (hoodie, sleeves pushed up) and subtitles as the
other POVs. New: one studio flat (`src/flat.js`) with a window and sliding curtains, a desk with a big monitor
(made-up video, a taskbar clock), a bed, a front door on a hinge with a dazzling street behind it, and 82 delivery
boxes (no brands, blank labels) that arrive in order and stack in "slots" (door first, then walls, then the middle,
then towers). Skin turns paler (its own materials, recoloured per frame) and forearms thinner. Strictly first person:
no mirror, no face. No words in the right 12% or bottom 18% (`node tools/render.js safe`). No full-screen flashes:
the curtains and the white are slow fades.

## Sound (no music, no voice)

`tools/sound.js`: birds and street noise muffled by the curtains, curtain rings, a hum that grows heavier, a
doorbell and a cardboard thud for each delivery, counter blips, typing and a clock at 3:40 AM, a low hit on the
shocking number, a closing-in drone and a sigh, the latch, the door creak, then birds, wind and street rushing in
with a rising shimmer as everything goes white. About -21 LUFS so the song added in Instagram sits on top.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, day counter, box counts per day, subtitles, fact cards, follow tag, door, eyelids, sound cues. |
| `src/flat.js` | The studio flat, curtains, monitor picture, door, boxes (`SLOTS`). |
| `src/hands.js` | Arms and hands (paler and thinner over the year), the phone. |
| `src/shots.js` | What happens at time t: camera, hands, curtains, boxes, door, lights, picture effects. |
| `src/stage.js` | Puts a shot onto the 3D world. |
| `src/frame.js` | One frame: render, blue cast, glare, white fade, title, counter, cards, follow tag, subtitles. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`, `safe`, `sound`. |
| `tools/sound.js` | All sound effects, written to `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4
    node tools/render.js safe       # words stay out of Instagram's button areas
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`.
