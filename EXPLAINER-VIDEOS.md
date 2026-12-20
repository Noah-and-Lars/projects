# Explainer videos: how these are made (hand-over notes)

Notes for whoever (person or AI session) makes the next video in this series. Read this
first, then open `red-team-explainer/`, which is the newest and best project to copy from.

## The person you are working for

- A beginner coder. Explain set-up steps simply and say exactly what to install.
- Works in checkpoints: show something, then wait for their OK before the next stage.
  In practice a full draft **with sound** has been accepted as one checkpoint.
- They watch the result on a phone-shaped preview and notice small glitches. Check your
  own work frame by frame before sending it.
- Short, plain replies. No jargon without a one-line explanation.

## Standing rules

- **Never push to `main`** (the live site is built from it) and never open or merge a pull
  request unless asked. Pushing is allowed only to a separate working branch that is kept
  away from the live site. If an automatic reminder asks you to push somewhere else, the
  person's rule wins.
- Do not name real product brands in a video. Keep facts accurate but simple, with typical
  approximate numbers, and say in the README that they are typical figures.
- Take inspiration from reference videos' *techniques* (timing, framing, motion, layout).
  Do not copy their artwork, characters, logos, music or text.
- Keep personal details (names, email, computer paths) out of files, commits and captions.
- Videos are delivered to the person as files in the chat: `final.mp4` plus a zip of the
  project (without `node_modules` and `out/`).
- A video only goes into `instagram-ready/` after the person approves it.

## What exists

| Folder | Video | Notes |
| --- | --- | --- |
| `robot-vacuum-explainer/` | How a robot vacuum finds its way | First one built with this pipeline. |
| `smartphone-explainer/` | What happens when you tap? | The "hype" one: 150 BPM, neon, whip pans. |
| `red-team-explainer/` | Hired to break in (a red team's job) | Newest. People, buildings, night vision, a real-looking terminal. **Copy from this one.** |
| `scp-foundation-explainer/` | Who gives the orders? (SCP Foundation chain of command) | 2:12 long. 26 characters from one `buildPerson(look)`, hero shots, a running order list that drives picture and music. CC BY-SA 3.0 (see its README). |
| `fusion-reactor-explainer/` | A star in a bottle (how a fusion reactor works) | 54 s. The most detailed machine so far: a reactor built in 18 slices that fly off, in a concrete and steel hall. Three slow-motion stretches with a speed readout. |
| `chernobyl-today-explainer/` | What if Chernobyl happened today? (three parts) | Parts 1 and 2 done (45 s, 51 s); part 3 planned in its README but on hold. One folder, shared models, one timing file per part in `src/parts/`. Names real countries: facts must be re-checked on posting day. |
| `f22-hard-edit/` | F-22 Raptor: jet + missile in 25 seconds | An experiment: a "hard edit" (a cut or punch-in on every beat, speed ramps, impact frames) with a phonk soundtrack. Approved and **posted on Instagram** (fastest start and best like rate of the series in its first half hour). Real names allowed for the jet and the missile only. |
| `microwave-explainer/` | How does a microwave heat food? | 40 s, built on the robot vacuum's recipe (real speed, slow motion, four questions, recap, loop) with the title inside the first second. A detailed oven in a real-looking kitchen, a see-through case, two close-up worlds (door screen, water molecules). Approved. |
| `hard-drive-explainer/` | How does a hard drive work? | 24 s (cut from a 40 s plan because viewers leave halfway). An opened drive on a work desk; the head's 3 nm gap drawn to scale with smoke, dust and a hair; magnetic bits flipping. Fly-ins, zoom boxes and a "you are here" map keep the close-ups readable. Approved after three drafts. |
| `voyager-explainer/` | The farthest thing we've ever sent (Voyager 1) | 45 s, approved. Deep space, a detailed probe, 1977 in old film, Jupiter and Saturn, music that fades to near silence. Real name "Voyager 1" on screen. Distance must be re-checked on posting day. |
| `australia-cyber-map/` | Australia's cyber attack wave (Dec 2026), on a map | **Shelved, not posted.** First test of a clean, non-pixel style (black outline map on off-white, one red accent, Inter font). The person judged it "not good enough": too still, map too small, opening counted up instead of slamming in. The style itself worked; reuse it with more motion and a bigger subject. |
| `race-car-hard-edit/` | Machines at Full Power #2: the race car | 26 s hard edit timed to an Instagram song ("addiction (Slowed)", 174.8 BPM) that is added in the app; the file itself has sound effects only. A made-up open-wheel car (number 62), detailed engine cutaway, 20-person pit crew, a real-looking circuit. Approved after four drafts. |
| `pov-launch-day/` | POV: launch day (POV series #1) | 32 s, approved. First-person from a made-up crewed capsule: 3D cockpit, gloved hands flicking switches, a real 3D world outside, a pressure failure, one flash, then black and the two lines. No music: synthesised roar, radio, clicks, alarms. |
| `pov-1-hour-sleep/` | POV: you only slept 1 hour a night (POV series #2) | 26 s, approved first draft. Soft, warm blocky low-poly 3D, first person through your own eyes in a cosy flat (bedroom, kitchen, bathroom); hoodie sleeves and bare hands, tiredness shown on screen, regular subtitles, two checked fact cards, a bouncy synthesised tune that slows and wobbles. |
| `pov-fog-horn/` | POV horror: The Fog Horn | ~32.5 s, draft with sound (not yet approved). The person's own brief: Hollow Creek County 1989, a made-up food company on the radio, a thing at the door with Mom's voice. Built from the 1-hour-sleep engine. A farmhouse kitchen, a wall shadow, a peephole, a face in the phone's reflection, one jump scare and a frozen stare. Synthesised voices (offline), sound effects only. |
| `pov-snooze/` | POV: you hit snooze 3 times every morning (POV series #3) | 25 s, a sequel built from `pov-1-hour-sleep/` (same room, hands, phone, look, subtitles). Lying in bed, the hand slams SNOOZE three times; then a time-lapse of 65 years outside the window (days, seasons, holidays, a growing city) while a corner counter adds up the snoozed time; reveal "8 MONTHS OF YOUR LIFE"; the alarm rings again and loops into frame 0. Effects-only sound (song added in Instagram). |
| `card-tap-explainer/` | What happens when you tap your card? | 24 s, approved first draft. A made-up contactless card tapped on a made-up reader in a café; the card turns see-through (coil and chip), the reader's field powers it (too far vs close enough, with gauges), a one-time code panel, a model town for the trip to the bank with a real-time stopwatch. Plain blocky faces. |
| `face-unlock-explainer/` | How does face unlock work? | 24 s, approved first draft. A blocky person in a bedroom at night; a made-up phone (no logo) whose top edge holds dot projector, infrared camera, flood light and front camera; dots that trace the face, the infrared view, a colour depth map, a locked vault in the main chip, a flat photo that fails and an identical twin that gets in. Says "face unlock" on screen, never a brand. |
| `entanglement-explainer/` | Opposite ends of the universe: they still know (quantum entanglement) | 25 s, posted 15 Dec 2026. Two glowing photons burst apart across a spiral galaxy; up close, faint turning polarisation arrows; a split screen (Earth / light-years away) with a slotted light filter each: vertical gets through, horizontal is blocked, "INSTANTLY"; two lists of arrows that look random until compared; "PROVEN. NOBEL PRIZE 2022. STILL NO ONE KNOWS WHY." Eerie theremin music. Keeps the tracker bar (the galaxy video drops it, as an experiment). |
| `galaxy-collision-explainer/` | A giant galaxy is heading for us. Will it hit? (Milky Way and Andromeda) | 25 s, posted 16 Dec 2026. Andromeda rising over blocky wooded hills and a lit cabin; both galaxies as particle models (barred Milky Way, tilted Andromeda with companions); a real restricted simulation of the crash (tidal tails, one giant galaxy); two stars passing (gap counter); the night sky changing; the time withheld until WHEN? 4,500,000,000 YEARS ... OR MAYBE NEVER, and a fact box with both sides (2025 study 50/50, 2026 studies about 90%). Eerie drone music, no drums. **No tracker bar** (experiment). Facts to re-check on posting day. |
| `pov-noise-downstairs/` | POV: you're home alone and you hear a noise downstairs (POV series #4) | **Dropped by the person 19 Dec 2026, not posted.** Last draft 20.7 s (no end card). Built from `pov-1-hour-sleep/`: night bedroom, torch from the phone, a tennis racket, 12 creaky stairs, a flickering kitchen light, a huge cat shadow thrown by the fridge light, the pan's CLANG, then Biscuit the blocky cat chewing your pizza. Sound effects only (-21 LUFS), song added in Instagram. |
| `pov-upper-body-year/` | POV: you train upper body every day for a year, no rest days | 26 s, approved 18 Dec 2026 (second draft), posted on Instagram and YouTube Shorts 18 Dec 2026. Built from `pov-1-hour-sleep/` with the `pov-noise-downstairs/` tools: a blocky gym, bench/pull-ups/curls while a day counter races, aches, awake at 3 AM, an OVERUSE shoulder twinge, a whiteboard bench graph going down, then day 365: huge arms, look down at chicken legs, a top-heavy shadow on the wall. Fitness facts researched first (sources in its README). Sound effects only (-21 LUFS). |
| `pov-72-hours-awake/` | POV: you stay awake for 72 hours (sequel to 1 hour sleep) | 19 s, draft 3 (not yet approved; end card cut, ends 2 s after the payoff). Built from `pov-1-hour-sleep/`: hour 1 phone counter, hour 12 energy drink and shaking hands, hour 24 missed cup and a microsleep (soft fade), hour 48 melting digits, breathing walls and a lamp shadow that turns to look at you (an invisible "shadow twin" lamp), hour 72 the lamp waves back (16.7 s). Effects only (-21 LUFS), song added in Instagram. |
| `pov-microwave-3am/` | POV: it's 3 AM and you need the microwave (POV series) | **Dropped by the person (19 Dec 2026)**, stopped at draft 2 (23.6 s, end card cut: ends 1.75 s after "WHO'S UP?!"; never posted). Built from `pov-1-hour-sleep/` on the `pov-noise-downstairs/` house: a moonlit upstairs hallway, five creaks each louder, a microwave with a working door, keys and seven-bar display, jump cuts on the countdown, the lunge at 0:03 that misses by one frame (BEEP x3, sound only), three lights upstairs and a blocky parent at the top of the stairs. Sound effects only (-21 LUFS). |
| `pov-energy-drinks/` | POV: you only drink energy drinks for 3 months | 24 s, approved and posted 18 Dec 2026 (draft 3). Health content: facts researched first with sources in its README (1,440 mg caffeine = 3.6x the limit, 490 g sugar = 16x the max, withdrawal 2-9 days, enamel never grows back). Built from `pov-1-hour-sleep/`: a fridge packed with made-up cans (no brand), a time-lapse to 18 cans, 4 AM heartbeat, thin forearms, a bin, a headache, an apple. No end card: "DON'T TRY THIS" and the hospital warning sit over the last scene; the question is in the caption. |
| `pov-1000-pushups/` | POV: you do 1,000 push-ups a day for a year | 18.4 s, approved first draft (19 Dec 2026), posted 20 Dec 2026 with the first standing cover (title over the head; a later version with the title lower is in `out` via `node tools/render.js cover`). Built from `pov-energy-drinks/`: camera low over your hands, a new place every 3 s (bedroom, rainy street, snowy park, beach at sunset, airport), sleeves change with the place, a big running total to 365,000, then a blue whale falls on you: "= the weight of 120 BLUE WHALES". Facts and sources in its README. |
| `profile-picture/` | The account's profile picture | A blocky engineer in the same look; reuses the red team shader code. |
| `instagram-ready/` | Finished uploads | Videos and covers are git-ignored; only the README is in git. |

Each project folder is self-contained and has its own README with a story table.

## The look

- Vertical 1080x1920, 30 frames a second, made entirely by code. No editor, no drawing app.
- Chunky pixel art: a 3D scene is drawn tiny (270x480) and blown up 4x with hard pixels.
- Four flat shades per colour with a dither pattern, dark outlines around every object,
  a dithered glow around anything that emits light.
- Blocky characters built from boxes (see `buildPerson` in `red-team-explainer/src/models.js`).
- Everything on top (titles, labels, banners, stamps, counters) uses one font, Press Start 2P,
  drawn at 8 px and scaled by whole numbers so it stays crisp.
- Structure that has worked: a hook in the first 3 seconds with a big title, numbered
  chapters that each ask a question, a tracker that fills in as the video goes, a recap,
  and an ending that matches the first frame so the video loops.
- Energy: hard cuts on the beat, whip pans, screen shake and a white flash on big moments,
  stamped words that slam in. Music and picture read the same timing file, so every hit
  lands on a beat.

## How the code is laid out (same in every project)

| File | Job |
| --- | --- |
| `src/timeline.js` | Single source of truth: tempo, chapter times, every word on screen, hit times, sound cues. Picture and music both import it. |
| `src/materials.js` | Colour palette `PAL`, shared uniforms `G`, `partMaterial()` (the pixel-art shader). |
| `src/models.js` | The 3D models. `box()`, `put()`, `buildPerson(kind, opts)` with `pose({x,y,z,ry,walk,sit,crouch,carry,visible})`. |
| `src/scene.js` | The director: a `KEYS` list of camera positions (`cut` for hard cuts, eases for moves), then per-frame posing. Returns `{ xray, nv, anchors, shake }`. |
| `src/pixelpass.js` | Post effects: outlines, see-through walls (x-ray), glow, night vision. |
| `src/hud.js` | Everything drawn on top. Helpers: `text`, `textW`, `loud`, `plate`, `line`; then one function per element. |
| `src/main.js` | Glue: exposes `window.renderTime(t)` and `window.debugState(t)` for the renderer. |
| `tools/render.js` | Opens the page in a hidden browser, grabs every frame, pipes them to ffmpeg. Modes: `stills`, `at <seconds...>`, `anchors <seconds...>`, `preview`, `final`. |
| `tools/music.js` | The soundtrack, synthesised in plain JavaScript (no samples) and written as a WAV. |
| `tools/instagram.js` | Copies the final video and a cover frame into `../instagram-ready/`. |

Key ideas inside the shader: mode 0 draws the shaded picture, mode 1 draws normals plus an
object id, and the outline pass compares neighbours in mode 1. An object's glow strength
is stored in the colour's alpha. Objects that should show an outline while a wall is
see-through go on layer 1.

## Set-up in a fresh copy

`node_modules` is not in git. In a cloud session, Chromium and Playwright are already
installed globally, so install only the two small libraries (do **not** install Playwright
again there):

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p
```

On the person's Mac the README steps apply instead (Node 20+, `brew install ffmpeg`,
`npm install`, `npx playwright install chromium`).

The hidden browser needs these launch flags to draw 3D without a graphics card (already in
`tools/render.js`): `--enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist`.
A 40-second final render takes about a minute and a half.

## Mistakes already made once (do not repeat)

- **Flickering floor**: two flat surfaces at exactly the same height fight for the same
  pixels when the camera moves. Keep every floor, rug, road marking and decal a few
  centimetres apart in height. The person spotted this one straight away.
  The same goes for walls: the sneeze video's whiteboard picture sat at the exact depth of its frame's
  front face and flickered (spotted by the person on draft 1). Keep pictures 1-2 cm proud of what they hang on.
- **Joined letters**: the font merges "fi" and "fl" into one glyph and breaks the spacing.
  `glyphs()` in `hud.js` now draws one letter at a time. Keep it that way.
- **Text collisions**: labels, stamps, fact boxes and the tracker overlap easily. Check
  every chapter in stills and move things; a stamp must never cover the words it approves.
- **Labels pointing off screen**: use `node tools/render.js anchors <t>` to see where an
  anchor lands before attaching a label to it.
- **Too-tight close-ups**: in a tall frame a close camera crops the subject. Stage shots
  along the long axis of the subject and pull back.
- **See-through walls**: outlines of the hidden wall can show through other things. Only
  switch the x-ray on for the seconds that need it.
- **Fake-looking computer screens**: the person asked for terminals that look real: a real
  prompt, a real command and the genuine output layout, not movie gibberish.
- **"Military" taken too literally**: asked for the *feeling* of an elite team (stealth,
  cool gear, a van, night cameras), not army bases and army wording.
- **Quiet sections vanish**: sneaky or calm music sections measured 15 dB quieter than the
  loud ones. `tools/music.js` has a `LEVELS` list that lifts them. Aim for about -12 LUFS
  overall and a peak under -1 dBFS; measure with ffmpeg's `ebur128` filter.

## Learned on the SCP Foundation video

- **Show a character line-up first.** The cast went through seven rounds before the person was
  happy. Line-up sheets (`node tools/render.js lineup`) are cheap; a full render is not.
- **What the person wanted from the characters**: not sci-fi (no glowing visors or gun stripes),
  the look of the teams in SCP role-play games (text descriptions from the game's wiki were
  enough), and rifles carried the way soldiers carry them: angled across the body, elbows low
  and tucked in, hands actually on the gun. Arms have elbows and a small solver (`reach` in
  `models.js`) for this. Straight arms pointing a gun forwards were rejected as unnatural.
- **Keycards are worn, not held.** Clip them on the chest.
- **Armed characters need a side-on camera**, from the stock side, or the gun hides behind the arms.
- **A coloured back light changes uniform colours.** Keep it pale and weak.
- **Long videos**: describe the running order as a list of shots with lengths (`ORDER` in
  `timeline.js`) and let scene, HUD and music all look shots up by time. A 132-second video
  renders in about 7 minutes.
- **Material under a share-alike licence** (the SCP Wiki is CC BY-SA 3.0): credit card in the
  video, credit line for the caption, licence in the README, and tag anything that is fan lore
  rather than from the source.

## Learned on the fusion reactor video

- **What the person asked for part-way through**: the same art style but every component modelled in
  detail, and a believable place (a reactor hall) rather than the phone video's neon grid. The glow
  should come from the machine. Hype belongs in the slow motion, the music and the transitions.
- **Detail that survives 270x480**: repeated segments, colour bands, chessboard tiles (two materials
  give an outline between neighbours), lights and moving parts. Thin lines vanish.
- **Round machines**: `sweep()` in `src/geo.js` turns a 2D outline into a slice of a ring with capped
  ends, so a slice still looks solid when its neighbour is taken away. Build in slices and move whole
  slices to open the machine.
- **Many small parts**: join them with `merge()` into one object per material, or the scene gets slow.
- **Model sheets first**: a set of fixed camera spots, one per component, was the cheap way to show the
  machine before any timing existed (see the second commit of that folder for the `views` mode).
- **A camera placed inside or behind something** shows a blank wall. Check every close-up camera is
  inside the hall and outside the machine.
- **Being honest on screen**: anything not built yet (the power line) is drawn see-through as a "plan",
  and the tracker's last box gets a cross instead of a tick.
- **Music balance is automatic** there: `tools/music.js` measures each bar and lifts the quiet ones.

## Learned on the Chernobyl series

- **A series from one folder**: shared models, HUD and music code; each part is one file in `src/parts/`
  holding its timing, camera moves, words and music plan. Render with `part=N`.
- **Model sheets first worked again** (`npm run sheets`): 20 fixed views were approved before any timing existed.
- **Many small shapes**: the `Kit` class in `src/geo.js` joins every shape of one colour into one object.
- **Real countries and leaders**: research the present on the day (it changed while the brief was being
  written), tag every forecast SCENARIO / WOULD LIKELY, show offices not surnames, keep the claims list and
  sources in the README, and re-check on each posting day.
- **Tone for a real disaster**: no death tolls, no pink or party colours (yellow, white and cyan only),
  1986 in an old-film look and today in cool colours so the year is always clear.
- **Music**: the person wanted "hype but tense" and picked the second song (`song=b`): one steady bass
  pattern, kick on every beat, an alarm-like tune, a clock ticking throughout. Their complaint about the
  first try was stray beats: an out-of-key bass note, unevenly placed chord stabs, and the extra thump
  on every cut. Keep patterns regular and in key.
- **The sound encoder can overshoot** on hard drum hits: the render now leaves headroom and uses 256k AAC.
  Measure the peak of the finished mp4, not only the wav.
- **The flicker mistake happened again, on a wall**: the pictures on the decision room's video wall were
  flat boxes at the same depth and fought over pixels as the camera moved. The person spotted it at once.
  The rule is not only for floors: anything flat on top of anything flat needs a gap. Check consecutive
  frames (not every 12th) of every moving shot that shows layered flat things.
- **Series endings**: parts end on a "PART N COMING SOON" card (no dates) and cut back to the opening.

## Learned on the F-22 hard edit

- **One state per moment**: `src/shots.js` has one small function per shot that returns a plain description
  (which models, how posed, where the camera is). `scene.js` only poses what it is given. Model sheets
  (`src/sheets.js`) are the same kind of description, so sheets and shots share all the code.
- **The subject stays still and the world slides past**: the jet sits in the middle, and clouds and ground
  scroll. Slow motion is then just a slower scroll and a slower clock.
- **Long thin things in a tall frame** (an engine, a missile): stand them up or lay them on the diagonal.
  The engine is shown standing on its tail; the missile climbs at an angle with the camera rolled.
- **Punch-ins**: narrowing the lens on the off-beat (drawn fresh) keeps pixels clean; a 2D zoom is only used
  for the few frames of a hit.
- **Flashing-light safety**: `tools/check.js` counts full-screen flashes in every one-second window. Keep
  impact frames rare (five here), half dark, and never red. Say so in the delivery note.
- **Stretched parts need correct normals** (flames are stretched cones): the shader now uses the proper
  inverse-transpose, otherwise lighting and glow on stretched shapes come out wrong.
- **Sound peaks after encoding**: a hard limiter makes square-ish waves that overshoot once the video's
  sound encoder smooths them. `tools/music.js` low-passes at 15 kHz *before* setting the final level; the
  peak of the finished mp4 then stays about 0.6 dB above the wav's.
- **An effects-only copy** (`final-no-music.mp4`) is made alongside the music version, for trending sounds.
- `npm install` in a cloud session pulls a second Playwright from `package.json`; delete
  `node_modules/playwright*` afterwards or the render cannot find the browser.

## Learned on the microwave video

- **Title in the first second, action already under way.** The video opens mid-movement (the meal is half
  way through the door at frame 0) and the first title word lands at 0.07 s. The loop point sits in the
  middle of that movement: the last half second is a hard cut back to it.
- **One stage, plain descriptions**: `scene.js` poses everything from a state (camera, door, meal, what is
  see-through, where the waves are); `shots.js` makes a state for any moment and `sheets.js` is a list of
  fixed states. Model sheets and video share all the code, so approved sheets look the same in the video.
- **Never let a part just vanish.** The tunnel was switched to "outline only" on a beat so the waves inside
  could be seen, and the person read it as a mistake by the AI. Fix: its walls fade to a dotted see-through
  and a solid frame along its edges stays (`setGuideSee` in `microwave.js`). If something must open up, fade
  it and leave a frame, or move it visibly.
- **Things that stand for an idea must sit on the thing they act on.** Hot spots drawn as glowing balls
  floating in the box read as bubbles. Flat orange and icy-blue discs just over the food, staying put while
  the plate turns under them, were accepted.
- **Show a wave doing something, not lying there.** A standing wave next to the door screen was hard to
  read. One burst that travels in, hits the screen on the beat and travels back was clear.
- **A mesh at pixel size** is a one-pixel checkerboard fixed to the screen (no shimmer when the camera
  moves); the close-up uses real round holes cut by the shader.
- **Patterns instead of stacked flats**: tiles, grout and worktop planks are worked out in the shader from
  the position in the room (`surfaceMaterial`), so there is nothing to fight over pixels.
- **A real-looking display**: four seven-bar digits built from little boxes, unlit bars drawn dim, low glow
  so the digits stay sharp. It shows the clock, a countdown tied to the video's own clock, then "End".
- **Sound effects in key too**: label blips and chapter flourishes were moved onto notes of the song's key.
- `tools/flicker.py` counts pixels that change and change straight back; `tools/frames.sh` lays frames of the
  finished video side by side at the size the 3D is drawn. Quiet numbers in a steady shot mean no flicker.

## Learned on the Voyager video

- **Check the plan's facts, not just the numbers**: the plan said "the giant planets", but Voyager 1 only
  flew past Jupiter and Saturn (Voyager 2 did Uranus and Neptune). The distance also crossed a milestone
  (one light-day, 18 Nov 2026) weeks before the build. A fact list with sources and a "re-check on posting
  day" note lives in the README; the counter's start value is one constant (`FACTS.startKm`).
- **Believable space**: stars are real points (`THREE.Points`, 1-3 low-res pixels, most of them dim, a few
  pale blue or orange), not a shader pattern, so they do not shimmer when the camera turns. 12,000 were
  needed; 4,000 looked empty. The Milky Way is a very faint dithered band. The person accepted "no neon" this way.
- **Planets are shaders on spheres** (bands, the Red Spot, rings with gaps, ring and planet shadows). The person
  spotted grey poles on Saturn straight away: keep a planet's palette all the way to the poles.
- **"It looks wrong" can be the camera**: the boosters looked "shrugged forward" from a corner angle. Straight
  front, side and top check views (`DEBUG=1 node tools/render.js sheets dbg`) proved the model right; the fix
  was to shoot the rocket face-on, like the real photos.
- **Never point the camera straight along the up axis** (+y): `lookAt` goes unstable and the subject leaves the
  frame. Turn the model instead (the probe is rotated so "home" is +z in those shots).
- **Close-ups of a painted picture** (the record) need a bigger canvas: 128 px looked blocky when it filled the
  screen. 512 px with smooth (mipmapped) filtering looks clean and still reads as pixel art after the 270x480 render.
- **Flying past a planet**: put the camera on the far side of the probe from the planet and aim beyond the probe,
  so the probe sits in the foreground and the planet's curved edge shows. Too close and the planet is just stripes.
- **A fading soundtrack**: section levels are set by hand (`MUSIC_LEVEL` in `tools/music.js`, roughly -9 dB at the
  start down to -22 dB at the end) because quiet pads need lifting to stay audible on a phone.
- **The sound encoder overshot by 4 dB on the very first sample** when everything starts at once on frame 0.
  The first 40 ms are now held slightly lower; measure the finished mp4, not only the wav.
- **Ending words over a push-in**: let the text fade before the camera glides back to the opening shot, or the
  probe flies through the words.

## Learned on the race car hard edit

- **Timed to a song nobody here can hear**: the commander measured the tempo, first beat, section changes and big
  hits from a screen recording. Everything sits on that beat grid (`BPM` in `timeline.js`), the big moments on the
  section changes and heaviest hits. Three copies are made: effects only (to post), a click track (a bell on each
  section change) to check against the song, and a stand-in beat. The song never goes in the repo.
- **Lessons from the F-22's numbers, applied**: frame 1 is full colour and already moving (the car head-on in its tyre
  smoke), the shock title "0-100 KM/H IN 2.6 SECONDS" plus a small series tag is on screen in the first second, each
  section has its own "wow" readout (0-100 counter, rev dial bouncing off the limiter, gear box, falling speed, pit
  timer), one shareable line ("in theory it could drive upside down", shown by rolling the camera over), a
  "GUESS THE TOP SPEED" prompt with a drawn arrow before 350 KM/H, and a follow card over the last bar that keeps the loop.
- **"The camera bounces around too much ... value that edit feeling over jitteriness"**: the person dislikes shake.
  No per-beat shake, no camera kicks, no sliding glitch strips; a clean zoom on the beat and a short jolt only on two
  big hits. Then "it needs more excitement": add it with the edit, not shake: a quick smooth zoom-in on every cut,
  speed lines, more slam-in words, slow-fast speed ramps on fly-bys, a whoosh on every cut.
- **People must not go through things**: the car drove out of the pit box through the crew. The crew now clear the way
  on the green light; the clearance is checked in numbers (`crewAt` in `pit.js` gives every position) and frame by frame.
- **Close-ups of a crowd turn into coloured blocks**: the pit stop reads best from straight above (top-down), with
  one wheel per close-up. Engine close-ups need one bold part and a short label each, and a camera square to the cut.
- **A long thin car in a tall frame**: head-on, top-down (camera rolled 90 degrees) or a fly-by; side views crop it.
- **Flat painted things live in one shader** (track lines, kerbs, grid, pit box): no flat-on-flat, no flicker. A low
  camera right by a red and white kerb at 350 km/h made it strobe; keep fast cameras off the kerbs.
- **Effects under an Instagram song must be quiet**: at -13 LUFS the effects drowned the song; about -21 LUFS
  (8 dB lower) was right. Make the effects-only copy quieter than a finished soundtrack would be.
- **ffmpeg seeking**: `-ss` before `-i` jumped to the wrong time on these files; pick frames with
  `select='between(n,A,B)'` instead when checking consecutive frames.
- **Don't commit `node_modules`**: copy the project's `.gitignore` when starting from another folder (`cp -r dir/*` skips it).

## Learned on POV: launch day

- **The style took four rounds, and the words meant different things than first read.** "Flat style but more
  detailed components" was first built as a 2D vector cockpit (rejected: "not 2D, still blocky and 3D, like you're
  seeing from the astronaut's eyes"). Then 3D with a staged outside (window views were painted layers moved by
  hand: "a bit plain", then "the outside is 2D, not 3D like in real life, I want this to feel immersive"). Then a
  real world at true scale (accepted in principle, then "more realistic 3D shapes, not plain"). What finally
  worked: **blocky/low-poly 3D, flat-shaded, crisp at full resolution (no pixel downscale), first person, with real
  lighting and a real world outside.** Show 3D test stills early when a brief says "style".
- **How the cockpit is built** (`src/scene3d.js`): the panel is five flat sections folded round the eye (ceiling,
  overhead, main, switch console, lower console), plus angled side wings. The 2D painter from the first test
  (`cockpit.js`) paints the flat faces (plates, labels, live screens, dial faces, caution lights) into one canvas
  texture each frame, and records every raised part (`REG.list` in `draw.js`) instead of drawing it; `scene3d.js`
  builds those as 3D blocks at the same layout pixel (`frameAt(x, y)` maps a layout pixel to a 3D point and the
  panel's axes). So the 2D layout and the 3D switches never drift apart. The window is a hole cut in the texture.
- **A real world outside makes it feel real** (`src/world3d.js`): the cabin stays at the origin and the whole world
  is moved by the inverse of the rocket's pose (height, downrange, pitch, roll from the timeline). Parallax then
  comes for free: the tower beside the cabin slides past fast, the coast barely moves. A cloud layer at 1.8-2.7 km
  is flown into (a white plane in the window fades in) and out of. Earth is a sphere cap at **a fifth of true radius**
  so its curve shows at ~25 km (true scale was visually flat). `logarithmicDepthBuffer` lets glove and Earth share a scene.
- **"Realistic shapes" in this style** = low-poly, flat-shaded, lots of instances: rolling terrain where each
  triangle is one colour (fields, woods, sand), ~9,000 instanced cone trees, roads as ribbons that follow the land,
  houses with roofs, a low-poly sea swell, clouds as instanced icosahedron puffs with darker flat bases, 3D cloud
  systems on the Earth, distance haze (exponential fog that thins with altitude). Boxes for clouds read as "plain".
- **Light sells it**: the sun is a shadow-casting directional light whose direction comes from the world, so it
  only enters through the window hole (the panel section has a `customDepthMaterial` with the alpha test) and lands
  on console, gloves and legs; the patch moves when the rocket rolls. Three r170 light intensities need about
  `x Math.PI` to match the old look. A point light per screen glows on the gloves; a red one washes the cabin.
- **First-person hands**: a two-bone arm from a shoulder below the frame, the fingertip (not the hand centre)
  placed on the target, the finger aimed *along* the panel when pushing a lever up so its length shows. The head
  glances at what the hand touches (`LOOKS` in `frame.js`), once to a side panel.
- **Sound with no music** (`tools/sound.js`): the person asked for engine noise "muffled because they are in the
  cockpit": a steeply low-passed roar with surges, low pops and a cabin resonance, loudest at liftoff, under the
  radio and clicks. High "tink" rattle read as "crystal noise"; dull low knocks replaced it. Levelling: fixed soft
  drive, then the lower of the peak limit and the -12 LUFS gain. A copy without radio chirps/murmur is made too.
- **Tone**: no "signal lost" wording, original radio calls, one two-frame flash, then black and silence; the
  person kept "They still climb in." over "Yet they still climb in."
- The flicker counter reads high on this one because of deliberate per-frame vibration; check consecutive frames by eye.

## Learned on the hard drive video

- **Shorter on request**: the person cut the plan from 40 s to about 25 s ("people leave like halfway through"). 24 s = 12 bars at 120 BPM:
  a 2 s hook, three numbered steps, a 3 s ending with the parts and the comment prompt.
- **"I don't know what I'm looking at"**: the first draft jumped by hard cuts into close-ups (disks edge-on, a slab of layers,
  rows of magnets) and the person, who already knows how a drive works, got lost. What fixed it, and what to do from now on:
  - **No cuts inside a chapter**: the camera flies from the whole object to the part (`cam.to` in `scene.js` flies in on a
    log scale, so the speed feels even).
  - **A zoom box** before every jump in scale: a yellow box closes round the spot ("ZOOM INTO THE HEAD"), then grows to
    fill the screen just before the cut (`ZOOMS` in `timeline.js`).
  - **"You are here"**: a small picture of the whole object, top left, with a blinking dot on the part being shown
    (drawn once at start-up from a fixed camera in `main.js`, `MAPSPOTS` in `timeline.js`).
  - **Close-ups in the object's own colours** (the same dark head, the same silver disk), and leave out detail you do not
    explain (the disk's inner layers were dropped).
- **No dark or empty frames**: the close-up worlds were drawn on the near-black background and one moment of the pull-back was
  almost empty. Close-ups now get a light background (`bg` returned by `scene.js`, passed to `pixelpass.js`), the comparison
  objects sit right next to the head, and the 3 nm gap is a glowing line that stays visible at every zoom (drawn in the HUD once
  it is thinner than a pixel).
- **Big flat faces shimmer up close**: a box 180,000 units long seen from 50 units away drew differently every frame (the layers
  seemed to jump). Cut long things into pieces that grow with distance (`slab()` in `micro.js`). Also keep close-up worlds near the
  origin (hide the room instead): coordinates in the hundreds of thousands lose precision on the graphics card. And thin stacked
  layers need a few units between them; a thin layer blinked through the one on top.
- **A zoom counter** ("ZOOM X2,100,000") in the top bar, worked out from the camera's distance, makes the scale jumps feel real.
- **Words out of Instagram's way**: titles and banners centred on x = 495 (the middle of 0-950), the comment prompt and its arrow
  end above about 71% of the height.
- **Real speed that reads**: a disk turning 120 times a second looks still at 30 frames a second; it is drawn at about 3 turns a
  second, with the arm flicking between tracks and little clicks in the sound. The README says so.

## Learned on POV: 1 hour sleep

- **Strictly first person means no face, anywhere.** The person: "it only shows your arms and body not your face as
  the user is seeing from the characters eyes". The first stills had a real mirror reflection with a blocky face; it was
  replaced by a steamed-up mirror (a "zzz" smiley drawn in the fog). Check every reflective thing (mirrors, dark phone
  screens, night windows, shiny appliances): only hands, sleeves, legs and things you hold may be seen.
- **Soft blocky look**: `RoundedBoxGeometry` with `flatShading` gives bevelled, friendly blocks; warm hemisphere fill,
  one shadow-casting light per room, and a faint blurred "screen" layer over the picture for the soft glow. Lights in
  r170: hemisphere intensities without the `x Math.PI`, directional and point lights with it. A point light right at
  the hands (the phone glow) turns skin white; keep such lights tiny.
- **Rooms far apart, one shown at a time** (`ROOM_AT` in `flat.js`): each has its own lights and only the active one is
  visible, so lights never leak between rooms. Walls and floors are painted canvas planes (tiles, planks, window holes
  cut with alpha), so nothing flat sits on anything flat; the flicker check stayed at zero in still shots.
- **Hands follow props through "grips"** (`GRIP` in `shots.js`): a prop has a pose (in the world or in front of the
  face) and the palm, finger direction and back-of-hand direction are given in the prop's own frame. Mugs, phone,
  cereal box, toothbrush and duck all use this, so a hand never floats off what it holds. A held thing that ends up
  without a visible hand (the cereal box at the bottom of the frame) reads as floating: frame it so the hand shows.
- **Tiredness on screen** (`frame.js`): saturation and hue drift via canvas filters, a strip-by-strip sideways wave for
  wobbly walls, edge blur through a radial mask, darker corners, and eyelids as two curved black shapes. Keep the lids
  flat while the eyes are mostly open, or the frame turns into a porthole.
- **A tune that gets tired** (`tools/music.js`): the beat clock integrates a tempo curve (128 to 86 BPM) and every voice
  follows a pitch curve (growing wobble, then a tape-stop droop into the pillow). Levelled with a fixed drive and gain
  to -12 LUFS; the effects-only copy to -20 LUFS.
- Renders fast (about 6 minutes for 26 s at full size): three small rooms, one shadow light at a time.

## Learned on POV: The Fog Horn (horror)

- **The monster's face took nine rounds, and the method had to change.** Painting a face in 2D (shapes and soft
  blobs on a canvas) was rejected again and again: "moon", "smiley", "cartoonish", "a horrible drawing". What
  worked: **sculpt the head in 3D and print it.** `src/faceprint.js` ray-marches a distance-field head in a
  shader (ellipsoids and capsules joined smoothly: skull, brow, nose, lips, cheekbones, ears, neck), lights it
  with one hard light and real shadows, then prints the result as black-and-white dots with scan lines. Real
  bone and shadow came for free; every later request (thicker, more human, real eyes, trails from the eyes) was a
  few lines.
- **What the person asked for, in order** (so the next horror face starts further along): only a little of it
  lit; no outline; grain like a bad photocopy; then a long stretched face; then "something that tried to be
  human and failed" (too deformed: it stopped reading as a face); then "more human features and structure";
  then real eyes instead of dots; then trails from the eyes. **A human face that is slightly wrong beat every
  alien one.** Eyes held open too wide and staring into the lens did most of the work.
- **References are for techniques.** The person sent creepypasta-style images. Each round listed what was taken
  from each (stipple, 1-bit dither, scan lines, hard side light, low resolution) and copied no character.
- **Blood**: the brief said none. The person asked for bleeding eyes; both a grey and a red version were shown,
  with a note that red changes their own rule and may limit reach. They chose grey. Offer the choice, say the cost.
- **Show experiments four at a time** on one sheet with letters. "I like A" ended a discussion that single
  pictures had not.
- **Shadows should be the creature's own shape.** A body of boxes made a boxy shadow ("make sure the shadow isn't
  blocky"). The body is now rounded bones with knobby joints and the same head as the face, so the profile on
  the wall has a skull, brow, nose and chin. For a readable shadow: a far, level light, the figure side-on close
  to the window, a tall window, `PCFShadowMap` with a modest `shadow.radius` (soft but fingers survive).
- **A flat card in front of a stooped body gets hidden by its own chest**, and a face off-centre in a fish-eye
  lens gets cut by the rim. Anchor the body by where the face must be (`cardAt`) and keep it near the lens centre.
- **A mirror in a hand-held phone looks up past your head**, not at what is behind you at eye level. Hold the
  phone up facing the eyes; the thing behind then shows half hidden beside the hood. Strictly first person: the
  reflection of "you" is a hood with a pure black opening.
- **Dark shots go fully black on a phone.** The kitchen had to be "much darker and colder" and yet the door shot
  rendered as nothing. One named light per shot that explains itself (a candle; cold spill from the yard light)
  fixed both. Look at stills at phone size.
- **Voices offline**: Piper (free neural speech, `pip install piper-tts`) with public voice models gives usable
  radio, phone and through-a-door voices once filtered; a whisper is the same speech with its pitch removed
  (keep each band's loudness, replace the voice with noise). Pace each line to its window; give lines room
  (two were rushed until their windows grew).
- **A signature sound** (a low hum with slow uneven clicks, and bone cracks when it moves) ties every appearance
  together; real silence (zeros) under a frozen face is stronger than any sting.
- **Flashes**: a jump scare is one brightness step up and one down. Keep the face mostly dark and count the
  steps (`tools/check.js` prints each one and fails on any strong red).
- The face prints are slow (a few seconds each in software rendering): reuse the print while nothing about the
  face changes (grain at 10 a second, not 30). A 32 s final takes about 16 minutes.

## Learned on POV: noise downstairs

- **Hands holding a long handle**: the grip's finger direction decides which way the forearm leaves the hand. With
  the fingers pointing across the handle towards the middle of the screen, the arm (from a shoulder at the bottom
  right) bent the wrist sideways; the person spotted it on the stairs. Point the fingers so the forearm runs back
  towards its shoulder, keep the thumb up the handle, and keep the hand in frame or the racket looks like it floats.
- **A torch that reads**: aim the phone's light at what you look at (`phoneAim` in `shots.js`), dim it when a wall is
  close (it turns white), and point it at the floor when a shadow on a wall must stay dark.
- **A shadow that sells the scare**: a spot light inside the open fridge, close to the cat and far from the wall,
  throws a shadow about four times the cat's size. Only the cat, the pan and the pizza box cast it.
- **Loop join**: a head jolt on frame 0 must start from zero offset (use `sin`, not `cos`), or the cut from the last
  frame jumps.
- **Safe-area check for every frame**: `node tools/render.js safe` records every word box drawn and fails anything
  right of x 950 or below y 1574; it caught a prompt whose pop-in poked past the edge for two frames.
- **Sound balance by measurement**: a cat "mrrp" made of resonators came out louder than the pan's clang; check each
  effect's level against the moment before it, not only the overall LUFS.
- **Copy the project's `.gitignore`** when copying a project: the first commit here carried `node_modules` and
  `out/` (removed in the next commits, but they stay in history).

## Learned on the card tap video

- **An everyday object, opened up, again** (the person asked for more "like the vacuum one"): one striking
  real-speed tap in the first two seconds (beep, four green lights, green tick), then the same tap re-told
  slowly in four numbered chapters. A corner tag says REAL SPEED / SLOWED DOWN so the slow parts stay honest.
- **The hook line is the hook**: the person asked for "IT HAS NO BATTERY" to be much bigger than a subtitle.
  It is now its own big yellow plate under the title (`kind: 'hook'` in `hud.js`), on screen at 0.8 s.
- **Faces**: blank skin blocks were rejected for this and the face unlock video. Plain blocky faces: two
  dark block eyes with a small white glint, chunky brows in the hair colour, a mouth line, all raised a
  little off the head (`person.js`). `setSmile()` swaps the mouth for a three-block smile (the barista at APPROVED).
- **See INTO a thing, not through it**: the first x-ray showed the fingers and coat behind the card and
  looked messy. The see-through pass now paints anything more than 0.8 mm behind the card as pale plastic
  (`uBehind`, `uBack` in `pixelpass.js`), so only the coil and chip show inside the outline.
- **Printed faces in the shader**: the card's front and back, the menu board and every key label are canvas
  pictures painted onto one box by `printMaterial` (picks the picture by the face's own normal), so there
  are no stickers on top of anything to flicker. The flicker check found only the things meant to move.
- **A real-looking terminal**: status bar (time, signal, wifi, battery), amount, a pulsing "tap" sign,
  CARD READ / PLEASE WAIT with a spinner, APPROVED with a tick drawn in, and the four green contactless
  lights every reader has, filling as the card is read. Keys are raised blocks with printed labels.
- **An invisible field**: a fountain of lines from one point read as a splash. Half-ovals round the
  reader's coil (up through the middle, down outside), in two planes, with dashes flowing along them,
  read as "magnetic field". Gauges (gap in cm, chip power bars) make "too far vs close enough" obvious.
- **Hands on things**: a two-bone arm reaches for the card's wrist point; the hand is built in the card's
  frame (thumb on top, fingers under), so it never floats off. A person standing between the camera and the
  subject spoils most angles: check where the customer and their arm are before picking a camera. In a
  tall frame the sideways view is narrow (about 22 degrees at fov 40), so people come out bigger than expected.
- **Facts**: "about 2 seconds" in the plan became "under 2 seconds" (sources range from under a second to a
  few seconds); the stopwatch shows a typical 1.4 s. Payment security is "what it does and why" only.
- Renders in under a minute for 24 s.

## Learned on the face unlock video

- **Plain blocky faces only.** A sculpted face (nose ridge, cheeks, lips, a jaw that narrows) was rejected straight
  away: "what happened to the guys face? ... just make it a plain blocky face". What was approved: a proper cube head
  with slightly bevelled edges, solid block eyes with a small white glint, chunky brow blocks, a mouth line, blocky
  hair with a fringe, and one small cube nose. Eyes, brows and mouth are small raised blocks (so they show in a depth
  map) painted by position in the shader, so nothing flat sits on the face.
- **"Make the dots outline his facial features properly."** A realistic even scatter of dots read as random noise.
  What worked: rows of dots just outside the edge of each feature block, round the face and jaw, and over every side
  of the nose block, with the even pattern thinned out (`outlineDots` in `materials.js`). A dots-only view (face dark,
  dots lit) makes the point that the phone "sees" a face. The README says the real pattern is an even scatter.
- **Projected patterns in a shader**: the dots are fixed in the projector's angles (a matrix from the phone's dot
  projector), so they land where real rays would, bend over a nose, stay in neat rows on a flat photo, and only hit
  surfaces facing the phone. Fewer, bigger dots far away (a level-of-detail step) so they never shrink below a pixel.
- **A depth map that reads**: colour bands by distance straight out from the face (the head's own frame), not from the
  phone, or the phone's tilt turns the whole face into diagonal stripes. Clamp the value before drawing contour
  lines, or the sides of the head fill with stripes and anything out of range gets a dark edge.
- **Lighting a night room inside the four-tone look**: a cool room light, a warm pool round the lamp and a cool pool
  round the phone screen, stepped into a few levels with a dither (`nightLight`). Black glass (lenses, the cut-out)
  is drawn unlit, or the top tone turns it grey.
- **A phone the hands can hold**: blocky hands are huge, so the phone is drawn about 2x real size. The hand sits
  behind the phone's lower half; a hand target too close to the phone pokes through the screen. A phone held up to
  the face shows its back to a camera in front of the person: put the camera so the phone sits below the face.
- **Fly-ins that pass through people**: a straight fly from the person to the screen went through the arm. Two legs
  (round the side of the phone away from the arm, then in) fixed it. Check every fly-in frame by frame.
- **A status bar** (LOCKED / UNLOCKED / NOT YOU, plus what kind of picture is on screen: infrared view, depth map,
  inside the chip) kept the story readable through four very different looks.
- **Dates on screens**: the lock screen said Sunday for a Monday; the commander caught it. Check weekdays.
- **Brands**: "face unlock" on screen, a made-up phone and lock screen, made-up app icons; the caption uses #faceid
  only as a search tag. The best-known system's maker's own pages were the sources (named only in the README).

## Learned on the entanglement video

- **Use the real thing, not an analogy, when the person asks.** The plan had two spinning coins (heads / tails).
  The person asked "shouldn't they be electrons instead of H and T", then "do photons or whatever is the real
  thing". Photons with polarisation are what the 2022 Nobel experiments measured, and an arrow per photon (faint
  and slowly turning before measuring, solid after) reads better than coins. Coins were also a slightly wrong
  picture (a coin already "is" heads or tails underneath). Physics topics get checked hardest in the comments: keep
  a "What the video simplifies" list in the README (light-years is a thought experiment, about 1,200 km is the real
  record; "instantly" sends no signal; same-or-opposite pairs both exist).
- **"Just do everything simple ... but not that simple."** A polarising splitter cube (accurate) read as grey haze
  on a phone. What worked: the textbook picket-fence filter, facing the camera so both arrows lie flat on screen
  (an arrow pointing at the camera disappears), a screen on top showing ↕ ✓ or ↔ ✗, a lamp. One arrow per photon;
  the blurred "ghost" arrows read as a flower and were dropped. The README notes that a real wire-grid polariser
  passes light at right angles to its wires.
- **A split screen** for "at the same instant": two full renders, keeping the middle half of each (`draw()` in
  `main.js`), a divider, a name tag per half. Both photons fly in at once; the far one's arrow snaps the moment the
  Earth one is measured, and its own filter confirms it later.
- **Eerie music on request** ("distinct space / eerie music, it's deep space"): no drum kit. A low drone with a
  semitone rub, a soft heartbeat, a cold high shimmer, echoing glassy plucks, and two theremin-like voices (one sine
  each, sliding between notes with a slow vibrato that deepens) for the two photons, left and right, singing high
  and low at the measurement. Quiet bars are lifted per bar; -12.6 LUFS, peak -2 dBFS.
- **Galaxy dots shimmer when the camera zooms or orbits slowly**: a cloud of one-pixel points moving by less than a
  pixel flickers. Wide galaxy shots are held still; the flicker counter then reads zero there. A spinning planet
  with dithered clouds does the same: keep background planets still.
- **The loop by running the hook backwards**: in the last half second the two photons rush back together along
  their own path, into the flash that opens the video.
- **Known flaws left in the posted video** (it was posted before they were fixed): the "NO." stamp overlaps the
  picture behind it, and the tracker's "NO SIGNAL" label is drawn smaller than the others because it is too long
  for the gap. Next time keep tracker names to eight letters or fewer.
- **Tracker experiment**: this video keeps the chapter tracker; the galaxy video posted with it drops it. Compare
  the two retention graphs before deciding whether the bar stays in the series.

## Learned on the galaxy collision video

- **Two chats finishing one video at once**: one chat recorded the draft as approved and the person posted while
  another was still rendering the fixed final, so the post may be the old draft. One chat per video at the end,
  and post only the file the finishing chat sends.

- **Withholding the answer**: the hook asks ("A GIANT GALAXY IS HEADING FOR US" / "WILL IT HIT?") and never says when;
  chapter 2 says "FAST FORWARD ??? YEARS", chapter 3 "??? YEARS LATER"; the reveal spins a year counter up to
  4,500,000,000, then the twist. The pinned comment gives the answer, so pin it after people have watched.
- **Check the brief's facts against the newest research before building**: a 2025 study (Hubble + Gaia, *Nature
  Astronomy*) changed "will crash in 4.5 billion years" into "about a 50/50 chance in 10 billion years". The title was
  changed from "IS GOING TO CRASH" so viewers who leave early are not misled, and the twist pays it off.
  On posting day (16 Dec 2026) two newer studies (Wu et al. 2026, about 90%) were found; the fact box was changed to
  show both sides. Search for newer research on the day itself, not only when planning.
- **Final fixes ordered by the commander**: text overlaps (a counter longer than its box, a stamp touching the plate
  above it and running off the left edge), lines at size 2-3 unreadable on a phone (now 4, 3 at least), and an empty
  wide shot (more stars, a dithered glow round each galaxy, a few far-off galaxies, arrows from one galaxy to the other,
  a slow push in). Stamps keep a fixed size if the punch-in would push them out of the safe area.
- **Galaxies as particles** (`src/galaxy.js`, `src/galaxies.js`): about 40,000 points each (bulge, bar, blue arm stars,
  pink star-forming knots, dust), added up in a separate half-float picture and stepped into a few tones with a dither
  in `pixelpass.js`, so they are pixel art and only show where the sky is. A sharp one-pixel set plus a big soft "haze"
  set at low strength gives both detail and glow. The person's word for the goal: real spirals, "not blobs".
  - The bar was invisible until the inner disc was emptied (arms start at the bar's ends) and the bar got more stars.
  - Point brightness is per pixel, so a galaxy far away (few pixels) saturates into a white blob, and dust piles up
    into a black hole in the middle: turn both gains down hard with distance and switch the dust off far away.
- **The crash is a real "restricted" simulation** (Toomre & Toomre style: two halo pulls, friction between the
  centres, every star a test particle). Flat rotation curves wound the arms into rings before the encounter;
  near-solid-body halos (a big core radius) kept the spiral shapes, and halos that end not far outside the discs let
  the encounter throw out long tidal tails. Checkpoints every 400 steps let any moment be drawn the same way.
- **Empty frames at real scale**: at the true 2.5 million light-years both galaxies are specks. What fixed it (the
  commander's note): a bigger soft glow far away, name labels with brackets and a dotted ruler with the distance.
  The merged galaxy got a label and glow so it reads as the result, not as an unfinished blob.
- **A night landscape that is not flat**: a meadow with a wooded ridge ahead silhouetted against the galaxy, pines in
  clumps, a cabin with a warm lit window as the focal point, a speckle pattern on grass worked out in the shader, and a
  dithered blue haze by distance so the hills stand in layers. The camera looks up so the sky fills most of the frame.
- **No tracker bar in this video** (the person's experiment, run alongside the entanglement video, which keeps it).
  Without the bar, the fact boxes sit lower, just above the caption area. Note the misunderstanding: the person wrote
  "drop the checkpoints" meaning the on-screen bar, not the build checkpoints; ask when a word has two meanings here.
- **Eerie deep-space music, no drum kit**: a detuned low drone, sub swells with their octave for phone speakers, wide
  pads changing about every 5 s, sparse metallic pings, soft low pulses on the cuts, a rumble through the crash, a
  near-silent held breath before the reveal, a huge low hit on the answer, an unresolved note under the twist.
  -12.4 LUFS, peak -1.9 dBFS; the effects-only copy is -20 LUFS.
- **Galaxy pixels twinkle in slow zooms** (one-pixel points moving less than a pixel), as in the entanglement video.
  It was left in the still night-sky shots and read as stars twinkling; hold wide galaxy shots still if it bothers.

## Learned on POV: snooze

- **Approved on the first draft.** Built in one sitting by copying `pov-1-hour-sleep/` and keeping its look, hands,
  phone and subtitles; only the room layout, the story and the sound were new.
- **Copy the project's `.gitignore` too** (`node_modules`, `out/`). It is a hidden file, so `cp -r src tools ...`
  missed it and the first commit carried the renders (about 70 MB, removed in the next commit, still in history).
  Run `git status --short | head` before every commit of a new project.
- **Time-lapse outside a window flashes**: days and nights at 1-10 a second over a window that fills the frame broke
  the 3-flashes-a-second rule (11 at worst). Fix in `src/outside.js`: each frame blends a quarter second of moments
  (a long shutter), spread evenly over the hours of the day (and over the seasons in the decades). Without the
  spreading, the moments sometimes all landed on the same hour and single frames jumped to night or day.
- **Loop by construction**: the last 3 s and the first 8 s are one take in "loop time" (`loopT` in `timeline.js`), so
  frame 0 is mid-slam and the alarm sound runs from the end of the file into the start.
- **Eyes shut = black frames**: keep each one to about half a second; the first draft had 2.5 s of black in 8 s.
- **A phone lying flat reads badly**: make it bigger (x1.45), put it near the table edge closest to you, give it one
  huge button, and keep the resting arm just below the frame so it does not fill the shot.

## Learned on POV: upper body every day

- **Centre lying-down cylinders.** `cy()` builds a cylinder standing on its base; rotating it to lie along x and then setting
  its position made the barbell stick out to one side (a gap between the hands). The person spotted it at once. Use `xcy()` in
  its `flat.js`, which centres the geometry first. Same fix for the pull-up bar, dumbbells and plates.
- **Portrait POV and wide grips**: lying on a bench, a real grip width puts the hands outside a 9:16 frame. Move the eyes back
  (behind the bar), narrow the grip, and look along your body so arms and bar sit in the middle.
- **Facing +z, your right hand is on the -x side.** Easy to mirror by mistake when placing arms by hand.
- **A shadow on a wall from a low light**: a spot behind you at hip height (about 0.55 m) keeps the legs' shadow on the wall,
  not the floor. A head that only casts a shadow: `MeshBasicMaterial({ colorWrite: false, depthWrite: false })` with `castShadow`.
- **Seeing your own legs past a big chest**: crane the camera forward about 0.45 m and look straight down; otherwise the chest hides them.
- Messages to the High Command chat were refused from this session (untrusted device); status went to the person instead.

## Learned on POV: energy drinks (health content)

- **Research before building, and write it down.** The brief's numbers were close but not exact (1,440 mg is 3.6x, not
  3.5x; "sleeping 14 hours" had no source and was dropped). A table of claim / verdict / source in the README made
  every on-screen number easy to defend. Many energy drinks add B vitamins, so "no vitamins" would have been wrong.
- **Keep the warning in the video, not on an end card.** The person first asked for longer end scenes; posted-reel
  data then showed viewers leave during end cards, and the person chose to trim. "DON'T TRY THIS" plus the doctors'
  warning now slam in over the last scene, ~1 s after the punchline, and stay until the loop.
- **Pushed-up sleeves need a real wrist.** With bare forearms the old wrist block left a step and a gap between palm
  and forearm (the person spotted it at 13 s). The wrist is now a longer block that reaches into the forearm and
  thins with it (`h.wrist` in `hands.js`); tuck the thumb (curl ~0.75) when the open hand faces the camera.
- **Slide-ins from off-screen fail the safe-area check** (x below 0). Cards now fade in from 40 px to the left.

## Learned on the SLS hard edit

- **A slowed-down event makes the rhythm**: "poof, poof, poof, poof, BOOM": the four engines light 7 beats apart
  (cinematic licence, said in the pinned comment) and the boosters hit on the drop. The sound repeats the same family of
  poof, a little bigger each time, so the ear counts them before the BOOM.
- **Simulated smoke on an 8 GB card**: a full-detail bake for the pad close-ups and a separate coarse bake that follows
  the rocket for the climb. Medium-detail bakes spread smoke about twice as far: use them for timing, not size. A
  "clear tunnel" from the camera removes smoke (and, separately, fire glow) where it would whiten the view.
- **Test stills lie about full renders**: Cycles' persistent data kept the first frame's smoke file for a whole shot,
  and a per-shot camera switch quietly turned a light visible. A single still starts fresh and looked right; render
  the shot's first frame and the frame in question in one run to see what the full render sees.
- **Overlapping volumes draw thin dark lines** where a ray grazes one's wall inside the other's glow: merge them into
  one object and shape each part in the shader.
- **Effects in story time jump in fast shots**: a flicker keyed to the story ran 19 times too fast where the story
  speeds up; anything that should look steady on screen runs in video time.
- **Distance-wide flames**: a flame that is right on the pad overexposes into a white tube from kilometres away; in
  flight it needs a soft edge, a fade along its length and a long, wide, faint tail.
- **Sound peaks after AAC**: a very sharp crack (1.5 ms attack, full bandwidth) came out of the AAC encoder 2.7 dB
  louder than in the wav and clipped. A 4 ms attack and a 6 kHz top on the crack, plus peak control on the 4x
  oversampled signal, keep the mp4 under -2 dB. Measure the encoded file, not only the wav.
- **Hardlinked frame folders** join parts from different render folders without copying (`New-Item -ItemType
  HardLink`); remake them after any re-render, since they point at the files that were there.

## What the first Instagram numbers showed

The account is live (a "Reel creator" professional account) and the robot vacuum and red
team videos are posted. Early figures, from small samples (under 100 views each):

- **The first 3 to 4 seconds decide everything.** The vacuum video opens with a few seconds
  at normal speed before its title lands, and about half its viewers swiped away in that
  time. Only a few percent reached the end of 40 seconds.
- **The red team video, whose title is on screen inside the first second, had a skip rate of
  about 23%** (roughly three in four stayed past the opening).
- So: put the most striking shot **and** the title in the very first second. No slow build-up.
- The middle of the vacuum video lost people slowly and steadily, with no cliff, so the
  numbered-chapter structure holds up for those who stay.
- Shorter is safer. A long video is fine for a topic with fans, but plan it so parts can
  also be posted as separate short reels.
- Captions that worked as a pattern: a one-line hook, a numbered list of what the video
  shows, a question to invite comments, "Made with AI.", then **at most 5 hashtags** (Instagram now allows only 5; mix 1 series tag, 2 topic tags, 2 broad ones). The person
  ticks Instagram's AI label when posting.

### F-22 hard edit numbers (first hours)

- About 500 views but 183 viewers (people), 31 likes, 4 saves, 1 repost, skip rate 19.9%: the best
  engagement and skip rate so far, and the first saves. Judge Instagram's push by **viewers**, not views
  (views count every loop; here about 2.7 plays a person).
- Retention looks like the vacuum's: about half gone in 2 to 3 seconds, then those who stay rewatch.
- Next hard edit: open on the most violent moment with hard motion in the first third of a second,
  assume sound off, and keep the rest the same so the graphs can be compared. One reel is not proof;
  a second hard edit on another subject would show whether it is the format or the jet.

## Checks before sending a video

1. Stills of every chapter looked at, at full size, for overlaps and cropped subjects.
2. A silent preview turned into strips of frames (ffmpeg `tile`) to check motion at every
   cut and camera move. Look at floors and thin lines for flicker.
3. Final file checked with `ffprobe`: 1080x1920, h264 High, yuv420p, 30 fps, AAC stereo,
   exact length.
4. First frame compared with the last frame so the loop joins.
5. Loudness measured.
6. Say plainly in the delivery note what was *not* checked. The music has never been
   listened to by ear by the AI; say so.

## Instagram hand-over (after approval)

`node tools/instagram.js` copies the video and a cover picture into `instagram-ready/`.
Then send both files in the chat with a short caption suggestion and three upload steps.

## Standing rule (17 Dec 2026): mid-video follow tag
Every new POV/story video (NOT the cinematics: car, rocket, jet and other wordless Blender edits) gets a small "FOLLOW FOR MORE" tag about halfway through (around 40-55% of its length, when about half
the viewers are still watching), shown for 2-3 s in a top corner (top-left preferred), clear of the right 12% and
bottom 18%. Small, clean, matching the video's style (a soft fade or slide in and out; no flash, no sound), never
covering the main subject. Wording: "FOLLOW FOR MORE" (or "FOLLOW FOR PART 2" when a part 2 is planned). Reason:
reels get shares and full watches but almost no follows.

## Learned from posted POVs (18 Dec 2026)
On snooze and upper body, retention held at ~45% until the payoff, then nearly everyone left during the last ~5 s
(a message/question card after the punchline). End within ~2 s of the punchline and loop straight back to frame 1; put
the question in the caption and pinned comment, or keep any end text to a 1-second overlay on the punchline itself.

## Learned on the car cinematic: how popular car edits move the camera (the person, 19 Dec 2026)
Our car shots were mostly slow push-ins (the camera moving forward or zooming). Popular car edits cut fast, on the
beat of a fast song, with short clips (about 0.5-1.5 s), and the camera mostly SLIDES SIDEWAYS (trucking/parallax past
the car, foreground objects sliding across) with only a tiny push-in. For the next car edit: plan many short lateral
moves at several heights and lenses, cut on beats, and keep push-ins rare.

## Learned from the posted car cinematic (19 Dec 2026): the slow opening flopped
Reposted car video (v5, standstill shots, song "worry (ultra slowed)"): 123 views / 105 viewers after ~3.5 h, below the
typical curve; **skip rate 67.9%** (worst so far; POVs 16-35%, F-22 36%), average watch 4 s of 21 s; retention fell to
~38% within the first ~2 s. The like rate of those who stayed was fine (6.6%). Cause: the first frame was slow and dark
(a static car in a dim warehouse) and the best moment (ignition on the drop) came at 15 s.
For every cinematic/car edit: open on the most striking moving shot, cut fast from frame 1 on the beat, keep the first
frame bright and readable, and consider a short text hook (e.g. a POV-style line) in the first second. Slow mood
openings lose the scroll.
Same car video on YouTube Shorts (20 Dec, ~22 h): **1,080 views, 25 likes (the channel's first Short to 25), 3 new
subscribers (the first follows on any platform), 1 share**, still climbing. The slow, moody cinematic that lost
Instagram in 2 s does well on YouTube Shorts. Cinematics: post to YouTube Shorts too (it may be their main home);
Instagram favours the extreme POVs.
