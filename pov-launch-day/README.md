# POV: launch day (POV series #1)

A ~30 s vertical video (1080x1920, 30 fps) seen through the pilot's eyes in a made-up crewed capsule.
Tense climb with radio calls to the ground, the pilot flicking real-looking switches, a pressure warning,
the master alarm, a hand on the guarded ABORT switch, then one flash and instant black and silence.
On the black: "Every astronaut knows this can happen." then "They still climb in."

Made-up rocket, crew and radio calls: no real mission, agency, logo or flag, and no real callouts.
Numbers on the screens are typical-looking figures, and the mission clock runs 4x faster than the video
so the sky can go from blue to black inside 22 seconds.

## Style

Blocky 3D (three.js) with flat colours, rendered crisp at full size (no pixel downscale, no dithering),
seen through the astronaut's eyes: the camera is the head, it shakes and glances around.
The cockpit is a folded panel of flat sections (ceiling, overhead, main, switch console, lower console),
each tilted towards the eye. Their faces are painted by the 2D painter (`cockpit.js`: plates, labels,
screens with live numbers, dial faces, caution lights), and every raised part is a real 3D block built on
top at the same spot: toggle levers, hinged guard covers, knobs, breakers, dial rings and needles, screen
bezels, the window frame, the hand controller, the checklist board. The painter records those parts in
`REG.list` instead of drawing them, so 2D layout and 3D parts never drift apart.
(A first, fully 2D flat test was rejected: the person wanted 3D. A second 3D test with a staged outside was
judged "2D, not like real life": the outside is now a real world the rocket flies through, with sunlight and shadows.)

## Story

| Time | What happens |
| --- | --- |
| 0 s | Already climbing: tower sliding down the window, "POV: LAUNCH DAY" title, ground calls liftoff. |
| 1-15 s | Radio calls as subtitles; pilot starts the event timer, turns DISPLAY to ASC, flicks PUMP B and COOL 2; sky darkens, clouds rush past, shaking builds. |
| 15.3 s | Amber ENG 2 PRESS light and MASTER CAUTION; crew reports a pressure warning. |
| 18.55 s | Red MASTER ALARM; ground calls abort; the hand lifts the ABORT guard. |
| 22.0 s | One flash (two frames), then black and total silence. |
| 23.5-31 s | The two lines fade in on black, then fade out; the video loops. |

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: radio calls, warning times, the end card. |
| `src/draw.js` | Palette and one function per component (toggle, guard, knob, breaker, gauge, caution light). |
| `src/window.js` | Window outline and sky colour by altitude (also the old 2D outside view). |
| `src/cockpit.js` | Layout and 2D paint of every panel (`L` holds the points the hands aim at). |
| `src/scene3d.js` | The 3D cockpit: panel sections, raised parts, window frame, outside (tower, clouds, Earth, stars), lights. |
| `src/world3d.js` | The real 3D world at true scale: the flight (height, downrange, pitch, roll from the timeline) moves the whole world by the inverse of the cabin's pose, so parallax is genuine. Pad, tower with gantry arms beside the cabin; 40 x 26 km of rolling low-poly land (each triangle one flat colour: fields, woods, sand, hill tops), ~9,000 instanced trees, roads as ribbons that follow the land, a town with roofs, an irregular coastline, surf and a low-poly sea swell; clouds are faceted round puffs (instanced icosahedrons) with flat shaded bases; distance haze (exponential fog by altitude); a cloud layer at 1.8-2.7 km we fly into (white-out) and out of; the Earth as a sphere (a fifth of true radius so the curve shows) with sea and land and 3D cloud systems (instanced flattened puffs) and a glowing rim; sky dome by altitude; stars; the sun, which is also the shadow-casting light that comes in through the window. |
| `src/hands3d.js` | Blocky arms and gloves: timed fingertip waypoints, a two-bone arm, finger curls per pose. |
| `src/hands.js` | The old 2D hands (first test only). |
| `src/frame.js` | State at time t (switch positions, lights, readouts, shake), subtitles, title, flash, end card. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final` (picture, then muxes `out/sound.wav` and `out/sound-no-beeps.wav`), `sound`. |
| `tools/sound.js` | All the sound, synthesised: engine roar, cabin rattle, radio crackle, switch clicks (`CLICKS` in the timeline), caution chime, master alarm, hard cut to silence at the flash. Levels itself to about -12 LUFS. `sound-no-beeps.wav` leaves out the radio chirps and the wordless radio murmur. |
| `tools/check.js` | Format, loudness and true peak, full-screen flash count per second, red share. |
| `tools/flicker.py` | Pixels that change and change straight back (flicker of layered shapes). |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav and out/sound-no-beeps.wav
    node tools/render.js final      # out/final.mp4 and out/final-no-beeps.mp4 (about 16 minutes)
    node tools/check.js && python3 tools/flicker.py

## Licences

Fonts: Inter and IBM Plex Mono (SIL Open Font License 1.1), copied into `assets/`.
