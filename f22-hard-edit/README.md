# F-22 Raptor: jet + missile in 25 seconds (a "hard edit")

A 25.6-second, vertical (1080x1920), pixel-art video about an **F-22 Raptor**: its engines,
its controls, and the missile it fires, with the camera riding the missile. It is an
experiment: the other videos in this series are calm explainers, and this one is cut as
hard as possible (a cut or a punch-in on every beat, speed ramps, impact frames, shake) to see
whether that does better. It is drawn entirely by code: no video editor, no drawing program,
no sampled sounds and no existing music.

The target is an **unmanned target drone over a test range**. Nothing in the video is aimed at
a person, a country or a real conflict. The jet carries no markings.

## The running order (16 bars at 150 beats a minute; every cut is on a beat)

| Time | Beats | What you see |
| --- | --- | --- |
| 0:00 | 0-8 | The jet screams past the camera, title slams in: **F-22 RAPTOR**. Seen from above, a pull into a vertical climb, then the camera dives into a nozzle. |
| 0:03 | 8-16 | One engine sliced open: **AIR IN** (fan), **SQUEEZE** (compressor), **BURN** (burner), **BLAST** (turbines and tail pipe). |
| 0:06 | 16-24 | The whole engine; time slows; fuel sprays into the tail pipe; the **AFTERBURNER** lights (first drop). 35,000 lb of push from each engine. The flat nozzles tilt to **STEER**. |
| 0:09 | 24-34 | The cockpit: side-stick, head-up display, screens. **FLY-BY-WIRE**: the stick talks to computers, the computers move ailerons, tail planes, rudders and wing flaps. A snap **ROLL**. |
| 0:13 | 34-40 | Super slow motion under the belly: the weapon bay **DOORS OPEN**, the launcher arm **PUSHES** a missile **OUT** (a 40 g shove, no rocket yet). |
| 0:16 | 40-56 | **IGNITION** (the big drop). Freeze frame: the AIM-120 AMRAAM in five parts. Then each part: the **SEEKER** (its own radar finds the target), the **FINS** (they twist to steer), the **ROCKET MOTOR** (solid fuel), **MACH 4**. |
| 0:22 | 56-64 | The target drone (no pilot, a test range). **LOCKED**. Slow motion. **HIT**. Hard cut back to the jet flying at the camera, which joins the first frame: the video loops. |

## The facts (approximate, rounded, and only the widely published basics)

Checked in December 2026 against public fact sheets. Real figures vary by version and many
details are not public; these are ball-park numbers for a general audience.

- **The jet** has two afterburning turbofan engines, each in the "35,000-pound thrust class", with
  flat ("two-dimensional") nozzles that tilt up and down to help steer. (US Air Force F-22 fact sheet.)
- **How a jet engine works**: a fan pulls air in, a compressor squeezes it, fuel burns in it, and
  the hot gas blasts out through turbines (which drive the fan and compressor) and the nozzle. An
  afterburner sprays extra fuel into the tail pipe for a burst of extra thrust.
- **Controls**: a side-stick and a throttle. The stick does not pull cables: it sends signals to
  flight computers, which move the control surfaces ("fly-by-wire"). The surfaces shown are the
  real kinds: ailerons and flaperons on the wing's trailing edge, leading-edge flaps, all-moving
  tail planes, and a rudder on each tail fin.
- **The missile** an F-22 carries in its main bay is the AIM-120 AMRAAM (six of them). It is about
  3.7 m (12 ft) long. The Air Force fact sheet lists four sections: guidance, armament, propulsion
  and control. The video shows them as seeker (a small radar of its own in the nose), guidance
  electronics, warhead (a plain labelled block and nothing more), solid-fuel rocket motor, and
  steering fins at the tail.
- **How it leaves the bay**: the doors open and a launcher arm pushes the missile down and out
  with compressed air and hydraulics, at a peak of about 40 g; the rocket motor only lights once
  it is clear of the jet. (Federation of American Scientists page on the launcher; the
  manufacturer's public data sheet gives similar figures.)
- **"Mach 4"** is the commonly quoted top speed. The official figure is not public (the US Navy's
  page says "classified"), so treat it as approximate.

Sources: af.mil and acc.af.mil fact sheets (F-22 Raptor, AIM-120 AMRAAM), navair.navy.mil
(AMRAAM), man.fas.org (LAU-142/A launcher), and the Wikipedia article on the AIM-120 for the
commonly quoted speed and length.

Not shown or said, on purpose: no company or manufacturer names, no logos, no national
markings, nothing about tactics, ranges or how to use any of it.

## Flashing-light safety

Bright full-screen flashing can trigger seizures in some viewers. This edit gets its energy from
cuts, zooms, shake and bass instead:

- only five "impact frames" in the whole video (one frame of black and white), never closer
  together than 1.6 seconds, and each is kept about half dark;
- nothing strobes and nothing flashes red;
- `npm run check` measures the finished file and counts the full-screen flashes in every
  one-second window. The limit used by broadcasters is three; this video's worst second has two
  (and those are ordinary cuts between a darker and a brighter shot).

## Set-up on a Mac (one time)

1. Install **Node.js** (version 20 or newer) from <https://nodejs.org> (pick the "LTS" download and run it).
2. Install **ffmpeg**. If you have Homebrew:

   ```bash
   brew install ffmpeg
   ```

3. Open the Terminal app, go into this folder, and install the project's parts:

   ```bash
   cd f22-hard-edit
   ```

   ```bash
   npm install
   ```

   ```bash
   npx playwright install chromium
   ```

## Making the video

```bash
npm run all
```

That makes the sound (`out/music.wav` and `out/sfx.wav`) and then two videos: `out/final.mp4`
(with the music) and `out/final-no-music.mp4` (the same picture with only the sound effects, for
putting a trending sound over it in the Instagram app). It takes about a minute and a half.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run sheets` | Model sheets: fixed views of the jet, engine, cockpit, bay, missile and drone, in `out/sheets/` |
| `npm run stills` | Two still pictures from every shot, in `out/stills/` |
| `npm run music` | Only the sound |
| `npm run video` | Only the videos (uses the sound if it exists) |
| `node tools/render.js sound` | Puts freshly made sound on the videos without drawing the frames again |
| `npm run check` | Checks the finished file: size, format, length, loudness, flashes per second |
| `tools/strips.sh` | Every second frame as contact sheets in `out/strips/`, for checking each cut |
| `npm run serve` | Plays it live in your browser at <http://localhost:8080> |
| `npm run instagram` | Copies the finished videos and a cover picture into `../instagram-ready/` (only after approval) |

To grab any single moment: `node tools/render.js at 16.0` (the number is the time in seconds).

## Trying other songs

Four songs fit the same picture (same tempo, same drops, same sound effects):

| Song | Style |
| --- | --- |
| A | Drift phonk: cowbell riff, kick on every beat, sliding 808 bass. This is the one on `out/final.mp4`. |
| B | Dark half-time phonk: slower, heavier drums, a low cowbell, long bass slides. |
| C | Rave: chord stabs, a hard kick with the bass bouncing between the beats. |
| D | Breakbeat: a broken drum pattern, a growling held bass, a fast arpeggio on top. |
| E | Smooth: far fewer notes. Long held melody notes, one long bass note a bar, plain steady drums, gentle pumping, no servo blips. Made because A to D felt "too jittery". |

To make them all (after `npm run all`):

```bash
SONG=b node tools/music.js && SONG=c node tools/music.js && SONG=d node tools/music.js
```

```bash
node tools/render.js songs
```

That writes `out/final-song-b.mp4`, `-c` and `-d` (add `SONG=e node tools/music.js` for the smooth one).

There is also a **calmer picture**: the same shots and cuts, but far less shake, no camera
kicks, shorter colour glitches and no white-out:

```bash
CALM=1 MUSIC=out/music-e.wav node tools/render.js final
```

That writes `out/final-calm.mp4`. To make one of them the main soundtrack, change
the default in the line `const SONG = ...` in `tools/music.js`.

## Matching a song chosen in Instagram

The tempo is one setting, so the whole edit can be re-timed to a song picked in the app:

```bash
BPM=139.08 npm run all
```

That writes `out/final-no-music-139.08bpm.mp4` (picture and sound effects only; add the song in the app).

The first one made this way is for **LONOWN, "worry (ultra slowed)"**. Its tempo was measured from
the public 30-second preview at 69.54 beats a minute; the video runs at double that (139.08), so
shot changes land on the song's beats and punch-ins on its half-beats. 64 video beats are 8 bars
of the song, 27.6 s. The afterburner lights 8.63 s in, the missile ignites at 17.27 s, the hit is at 25.9 s.
The start point in the song still has to be set by ear in the app: slide it until a drum hit lands
on the very first frame.

### Version 2 for that song: big moments moved onto its accents

A screen recording of the song in the app showed where its drums really hit. With the song started at
0:00 its bass drops in at 3.45 s and again at 17.26 s, which the video already matched, but the
afterburner (8.63 s) fell on a weak beat. `LAYOUT=worry` moves it to the song's accent at 9.5 s and the
bay doors to the accent at 16.0 s; the wide cockpit shot and the wing-flaps shot were dropped to make room.

```bash
BPM=139.08 LAYOUT=worry npm run all
```

### Version 3: reworked round the song's shape (both the slowed and the ultra slowed version)

Two screen recordings of Instagram's music editor, with the song at 0:00, showed that both versions are
the same song at two speeds (87.95 and 69.535 beats a minute) with the same shape: 31 beats, the last
two nearly silent, then the bass slams in. `LAYOUT=worry2` is built on that:

- the super slow motion (doors, launcher) sits in the song's silence, and IGNITION lands on the slam;
- each part starts on one of the song's bar lines; the afterburner lights on one too;
- most shots are twice as long as before, and the pull-up shot is gone. 90 video beats in all.

```bash
BPM=139.07 LAYOUT=worry2 npm run all
```

```bash
BPM=175.9 LAYOUT=worry2 npm run all
```

The first is for the ultra slowed version (38.8 s), the second for the slowed version (30.7 s). In the
app, the song must start at 0:00. Only the first 27 s of each song could be heard (the recordings loop),
so everything after the ignition is placed on the beat but not on known accents.

### Version 4 (slowed version chosen): the engine section is one smooth move

The engine tour no longer cuts. The camera rests on each part (fan, compressor, burner, turbines), then
glides to the next so that it arrives on the beat, pulls back to show the whole engine, and pushes in to
the tail pipe. No shake, camera kicks, punch-ins or colour glitches in that stretch, and each word clears
before the camera moves on. This is now how the engine section works at every tempo and layout.

## Where things are

| File | What is in it |
| --- | --- |
| `src/timeline.js` | **Start here.** The tempo, the list of 36 shots, every word on screen, the hits and the sound cues. |
| `src/shots.js` | The staging of each shot: camera, how the models are posed, sparks and smoke. |
| `src/jet.js` | The jet: body, intakes, wings, tails, nozzles, weapon bay. Everything that moves is on a hinge. |
| `src/engine.js` | The engine sliced open: fan, compressor, burner, turbines, afterburner, nozzle, flowing air. |
| `src/cockpit.js`, `src/screens.js` | The cockpit and the pictures on its screens. |
| `src/missile.js` | The missile (with its insides) and the target drone. |
| `src/world.js` | Sky, clouds and the desert. |
| `src/fx.js` | The edit effects: zoom punches, shake, impact frames, colour split, smear. |
| `src/hud.js` | Everything drawn on top: title, stamped words, banners, labels, the head-up display. |
| `src/materials.js`, `src/pixelpass.js`, `src/geo.js` | The pixel-art look and the building blocks (same recipe as the other videos). |
| `tools/music.js` | The soundtrack and the sound effects, made from maths. |
| `tools/render.js`, `tools/check.js` | Drawing the frames; checking the result. |

### Easy things to change

- **Words on screen**: `TITLE`, `STAMPS`, `BANNERS`, `LABELS`, `CHIPS` in `src/timeline.js`.
- **A calmer edit**: lower the numbers in `HITS` in `src/timeline.js` (shake and zoom), shorten
  `GLITCH`, or empty `BIG` to remove the impact frames.
- **No off-beat punch-ins**: remove the three lines after "punch-in" near the end of `src/shots.js`.
- **The song**: `BASS` and `RIFF` (the notes) and the list of `bar(...)` lines in `tools/music.js`.
- **Colours**: `PAL` at the top of `src/materials.js`, and `C` at the top of `src/hud.js`.

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).

## Draft history (what each polish pass changed)

- **Draft 1**: the first complete version with sound.
- **Pass 1**: on the second beat of every shot the lens now snaps tighter (a real punch-in, not
  only a shake). The cockpit shot shows the head-up display *and* the screens. The missile
  freeze frame was re-framed so no label line crosses another. Impact frames are kept half dark.
  The slow-motion bar before the big drop is quieter, so the drop hits harder. The sound is
  smoothed before its final level so the peak stays under -1 dBFS after encoding.
- **Pass 2**: the title no longer covers the jet in the opening shots. The missile's turn is now
  seen from far off with its smoke trail hanging in the sky. Every hit also kicks the camera
  round a few degrees, and the busiest bars get extra half-beat hits.
- **Pass 3**: more detail on the jet (wheel and engine door outlines, wing seams, strip lights),
  so the belly shot is no longer plain. The launcher shot now looks up into the bay, so the push
  is easy to see.
- **Pass 4**: labels and fact chips are a size bigger. The fireball has more shades and rolls
  out dark smoke as it cools. One hard-to-read stamp changed colour. Final checks run.

## Choices made while the owner was away (each is easy to reverse)

- **Tempo**: 150 beats a minute, so one beat is exactly 12 frames and 16 bars is 25.6 s (`BPM` in `src/timeline.js`).
- **Setting**: dusk, with the jet standing still in the middle of the world and the sky sliding past.
- **Engine shown standing on its tail** (the jet is in a vertical climb), because a long engine fits a tall screen that way.
- **Missile**: AIM-120 AMRAAM from the main bay, pushed out by a launcher arm. The side bays and the smaller missile are not shown.
- **Numbers on screen**: 35,000 lb (engines), 40 g (launch), Mach 4 (missile). Nothing in the controls section.
- **The drone** is a made-up small orange target drone, not a copy of a real one.
- **No markings** on the jet at all.
- **Accent colour**: orange instead of the pink used in the fusion video (`C` in `src/hud.js`).
- **Impact frames**: five, each half dark. Remove them all by emptying `BIG` in `src/timeline.js`.
- **The no-music copy** keeps the sound effects (jet, afterburner, doors, rocket, hit) rather than being silent.

