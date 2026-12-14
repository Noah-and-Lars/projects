# POV: launch day (POV series #1)

A ~30 s vertical video (1080x1920, 30 fps) seen through the pilot's eyes in a made-up crewed capsule.
Tense climb with radio calls to the ground, the pilot flicking real-looking switches, a pressure warning,
the master alarm, a hand on the guarded ABORT switch, then one flash and instant black and silence.
On the black: "Every astronaut knows this can happen." then "They still climb in."

Made-up rocket, crew and radio calls: no real mission, agency, logo or flag, and no real callouts.
Numbers on the screens are typical-looking figures, and the mission clock runs 4x faster than the video
so the sky can go from blue to black inside 22 seconds.

## Style

Flat style, not pixel art: every part is drawn in a 2D canvas from solid colours with crisp edges and at
most three tones (base, light edge, dark edge), but with a lot of components (breakers, toggles with
guards, rotary knobs, dials, caution lights, screens with live numbers, a checklist, the hand
controller, harness straps, gloved hands).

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
| `src/window.js` | The outside view: sky colour by altitude, tower, clouds, the Earth's edge, stars. |
| `src/cockpit.js` | Layout of every panel (`L` holds the points the hands aim at). |
| `src/hands.js` | Arms and gloves; each hand follows a list of timed waypoints. |
| `src/frame.js` | State at time t (switch positions, lights, readouts, shake), subtitles, title, flash, end card. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`. |

## Set-up

Nothing to install in a cloud session (Chromium and Playwright are already there; the 2D canvas needs no
libraries). On a Mac: Node 20+, `brew install ffmpeg`, `npm install playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/

## Licences

Fonts: Inter and IBM Plex Mono (SIL Open Font License 1.1), copied into `assets/`.
