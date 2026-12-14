# Quantum entanglement explainer: "Opposite ends of the universe. They still know."

A 25-second vertical (1080x1920, 30 fps) pixel-art explainer for Instagram Reels about quantum
entanglement, made entirely by code like the other explainers in this repo: a tiny 3D scene drawn at
270x480 and blown up 4x, words drawn on top, and a soundtrack synthesised from maths.

## The story

| Time | Shows |
| --- | --- |
| 0-2.1 s | **Hook.** Two glowing photons burst out of one flash and streak apart across a spiral galaxy (moving from frame 0). 0.07 s "OPPOSITE ENDS / OF THE UNIVERSE", 0.6 s big yellow "THEY STILL KNOW", 1.2 s "NO ONE HAS / WORKED OUT WHY". |
| 2.1-8.3 s | **1 A LINKED PAIR.** The two photons close up, joined by a dotted line. "MADE TOGETHER, SO THEY ARE LINKED." Each carries a faint, slowly turning arrow and a "?": "NEITHER HAS A DIRECTION UNTIL ONE IS MEASURED." |
| 8.3-14.6 s | **2 MEASURE ONE.** Split screen: ON EARTH (left) and LIGHT-YEARS AWAY (right), each photon flying at the same slotted light filter. The Earth photon reaches its filter: VERTICAL, it gets through (✓). At that instant ("INSTANTLY") the far photon's arrow turns horizontal; when it reaches its own filter it is BLOCKED (✗). "ALWAYS OPPOSITE, HOWEVER FAR APART." |
| 14.6-20.8 s | **3 FASTER THAN LIGHT?** "SO CAN EARTH SEND A MESSAGE FASTER THAN LIGHT?" "NO." Two lists of results (↕ / ↔): each looks random on its own; only when the lists are compared are they always opposite. "COMPARING NEEDS A NORMAL SIGNAL: NOT FASTER THAN LIGHT." |
| 20.8-25 s | "PROVEN." "NOBEL PRIZE 2022" "STILL NO ONE KNOWS WHY." then "WHY DO YOU THINK THIS HAPPENS?" with an arrow to the comments. The two photons rush back together into the flash: the video loops. |

A tracker along the bottom fills in: LINKED > MEASURE > OPPOSITE > NO SIGNAL (the last one a cross).

## Facts and sources

Numbers and wording are kept simple on purpose.

| Claim | Notes | Source |
| --- | --- | --- |
| Two particles made together can be entangled: measured the same way, their results always match up (here: always opposite) however far apart they are. | Depending on how the pair is made, the results are either always the same or always opposite. The video uses an "always opposite" pair. | Nobel Prize in Physics 2022, popular science background, nobelprize.org |
| Neither has a set result before it is measured. | This is what the Bell-test experiments showed: no "hidden instructions" fixed in advance can explain the results (unless you accept even stranger ideas, see below). | Same; also the Stanford Encyclopedia of Philosophy entry "Bell's Theorem" |
| You cannot use it to send a message faster than light. Each side alone looks random; the match only shows when the lists are compared, which needs an ordinary signal. | The "no-communication theorem". The video never shows one photon *making* the other flip. | Stanford Encyclopedia of Philosophy, "Quantum Entanglement and Information" |
| Proven by experiment; Nobel Prize in Physics 2022 to Alain Aspect, John F. Clauser and Anton Zeilinger. | "For experiments with entangled photons, establishing the violation of Bell inequalities and pioneering quantum information science." Their experiments measured the polarisation of pairs of photons, as in the video. | nobelprize.org press release, 4 October 2022 |
| No one agrees on *why*. | Physicists still argue about what is really going on (for example "Copenhagen", "many worlds", "pilot wave"): the maths and the experiments agree, the interpretations do not. | Stanford Encyclopedia of Philosophy, interpretation entries |

What the video simplifies (worth knowing if someone comments):

- **"Light-years away"** is the thought experiment, not a test that has been done. The longest real
  tests sent entangled photons about 1,200 km apart (via a satellite, 2017). The theory says distance
  makes no difference, and every test so far agrees.
- **"Instantly"** means the results match no matter how close in time the two measurements are; nothing
  travels between the photons and nothing can be used to send a signal.
- **The slotted filter** is the classic "picket fence" picture of a polariser from textbooks (vertical
  slots let vertically vibrating light through). A real wire-grid polariser works the other way round:
  it passes light vibrating at right angles to its wires. Real experiments often use a polarising
  splitter cube with two detectors instead.
- **The dotted line** between the photons only means "linked". Nothing travels along it.
- The photons are drawn as glowing balls with arrows; real photons are not little balls.
- The galaxy, Earth view and the far world (a made-up rusty planet next to a red star) are background
  scenery; the measuring device is made up (no brand).

## How to make it

In a cloud session (Chromium and Playwright are already installed):

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p
node tools/music.js            # out/music.wav (music + effects) and out/fx.wav (effects only)
node tools/render.js final     # out/final.mp4 and out/final-no-music.mp4 (about a minute)
node tools/check.js            # format, length, loudness, peak, flash count
```

On a Mac: Node 20+, `brew install ffmpeg`, `npm install`, `npx playwright install chromium`, then the same.

Other tools: `sh tools/sheetcheck.sh` (model sheets), `node tools/render.js at 3 9.5` (stills at any
moment), `node tools/render.js anchors 3` (where labels point), `python3 tools/flicker.py` (flicker
counter), `sh tools/frames.sh name start step count` (frames side by side).

## Files

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing and every word on screen. Picture and music both read it. |
| `src/shots.js` | What is on screen at any moment (chapter 2 returns two states for the split screen). |
| `src/scene.js` | Poses the 3D world from a state. |
| `src/models.js` | Photons (core, glow, trail, polarisation arrow), the dotted link, the birth flash, the slotted filter, planets. |
| `src/space.js` | Stars, the faint Milky Way, the spiral galaxy (points), a star seen up close. |
| `src/materials.js`, `src/pixelpass.js` | The pixel-art look (four tones, dithering, outlines, glow). |
| `src/hud.js`, `src/pixfont.js` | Everything drawn on top: titles, banners, labels, fact boxes, lists, tracker, prompt. |
| `src/sheets.js` | Model sheets (fixed states) used for the style stills. |
| `tools/music.js` | The soundtrack, eerie on purpose ("spooky action at a distance"): a low drone, a soft heartbeat, a cold shimmer, echoing glassy plucks and two theremin-like voices answering left and right. D minor, 115.2 BPM, 12 bars = 25 s so it loops. Also an effects-only copy. |
| `tools/render.js`, `tools/check.js` | Rendering and the checks before sending. |

Font: Press Start 2P (SIL Open Font License, see `assets/`).
