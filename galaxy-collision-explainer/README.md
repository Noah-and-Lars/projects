# The Milky Way and Andromeda crash (pixel-art explainer)

A ~25-second vertical video (1080x1920, 30 fps), made entirely by code in the same chunky pixel-art
style as the rest of the series. The hook withholds **when** the crash happens; the answer is the
payoff near the end, with the 2025 twist that it may never happen at all.

**Status: posted on Instagram, 16 Dec 2026.** The fixed final (`out/final.mp4`, commit def1978) is in `instagram-ready/`
(`npm run instagram`). Note: the post went up at about the same time as this final was pushed, so the file actually
posted may be the earlier draft (old 50/50-only fact box, the stamp running off the left edge, the gap number out of its box).
Caption and pinned comment: `CAPTION.md`. Contact sheet: `previews/contact-sheet.jpg`.

Changes in the final (16 Dec 2026): no text overlaps anywhere (the gap number no longer runs out of its box, the
"...OR MAYBE NEVER" stamp is smaller, lower and fully inside the safe area); all small lines (counter labels, units,
labels, fact boxes, the ruler) are now at least size 3 and mostly size 4, so they read on a phone; the wide
2.5 MILLION LIGHT-YEARS shot gets more background stars and the faint band, a slow push in, a dithered glow round both
galaxies, a few far-off galaxies and yellow arrows sliding from Andromeda to the Milky Way; the 50/50 fact box now
says scientists disagree (newer 2026 studies, see below).

Experiment in this video: **no chapter tracker** along the bottom (the person asked to drop it, to see whether
it changes how many people leave). Chapter headings, words and timing are otherwise as in the series.

## Story (plan, ~25 s, 96 BPM, 10 bars)

| Time | Shows |
| --- | --- |
| 0-2.5 s | Andromeda filling the night sky over blocky wooded hills and a cabin, already growing. Title "A GIANT GALAXY IS HEADING FOR US" (0.07 s, "US" on the big red plate), big yellow hook plate "WILL IT HIT?" (0.62 s). No time given; the ending answers the question. |
| 2.5-7.5 s | 1 HOW FAR, HOW FAST? Speed counter (0 to 400,000 km/h) while the camera pulls out from the Milky Way (YOU ARE HERE) to show both galaxies at true distance: glow, name brackets and a dotted 2.5 MILLION LIGHT-YEARS ruler. |
| 7.5-13.75 s | 2 THE CRASH: "FAST FORWARD ??? YEARS" (SIMULATION) - first pass (CRASH!), tidal tails, falling back, ONE GIANT GALAXY (bracket, glow). 11.25 s: two stars glide past each other (NOT TO SCALE) with a gap counter to 40,000,000,000,000 km, stamp ALMOST NONE COLLIDE. |
| 13.75-18.75 s | 3 YOUR NIGHT SKY: the same hills. TODAY (Andromeda a faint smudge, labelled), ??? YEARS LATER (huge), THE CRASH (torn galaxies, new stars), MUCH LATER (one giant glow). |
| 18.75-22.5 s | WHEN? The year counter spins up to 4,500,000,000, "IN ABOUT 4.5 BILLION YEARS" (20 s), then the red stamp "...OR MAYBE NEVER" (21.25 s) and the fact box "CHANCE IT HITS WITHIN 10 BILLION YEARS: 2025 STUDY: 50/50, 2026 STUDIES: ABOUT 90%". |
| 22.5-25 s | "WOULD YOU WANT TO SEE IT?" with an arrow, then back to the opening (loop). |

## Facts used (typical rounded figures; re-check on posting day)

| Claim on screen | Source |
| --- | --- |
| Andromeda is about 2.5 million light-years away | NASA, "NASA's Hubble Shows Milky Way is Destined for Head-on Collision" (31 May 2012): "now 2.5 million light-years away" |
| It is coming towards us at about 400,000 km/h (about 110 km/s) | Same NASA article: "about 250,000 miles per hour" (= about 400,000 km/h) |
| The long-quoted answer: a crash in about 4.5 billion years | ESA/Hubble release heic2508 (2 June 2025): "the long-held prediction that the Milky Way galaxy will collide with the Andromeda galaxy in about 4.5 billion years" (NASA 2012 said about 4 billion years to the encounter, merged about 2 billion years later) |
| 2025 study: only about a 50/50 chance they merge in the next 10 billion years | ESA/Hubble heic2508; Sawala et al., *Nature Astronomy* (2 June 2025), using Hubble and Gaia data. A head-on crash in only 4-5 billion years: about 2% |
| 2026 studies: about 90% | Wu et al., "The Fate of the Milky Way-Andromeda System: To Merge or Not?", *Astrophysical Journal Letters* (2026, arXiv:2603.22863): 90% in their main model, median merger in 6.5 billion years, but "inconclusive" (64.7% to 100%). Wu, Huang & Zhang, arXiv:2612.10982 (7 Dec 2026, Gaia DR4, submitted, not yet reviewed): 94.3%, median 5.1 billion years. A news report (10 Dec 2026) says Sawala reads the new Gaia data the other way (they might not merge); no paper found for it yet, so it is not on screen. "...OR MAYBE NEVER" stays true: no study rules a miss out. |
| Stars almost never hit each other | NASA 2012: "stars inside each galaxy are so far apart that they will not collide with other stars" |
| The night sky would change (star birth, a huge glow) | NASA 2012 illustration captions ("the sky is ablaze with new star formation"); ESA 2025: a merger "would trigger a firestorm of star birth" |
| Gap between stars near the Sun: about 4 light-years | The nearest star is about 4.2 light-years away |

Notes for honesty: the night-sky pictures are illustrations (the sky drawn the way the NASA artwork shows
it). The ESA release also notes the Sun will likely burn out in about 5 billion years.

**Re-checked 16 Dec 2026**: the two 2026 studies above were found and the fact box changed to show both sides. Re-check again if posting much later.

## The look and how it is made

- `src/galaxy.js`: both galaxies as particles (stars, blue young stars in the arms, pink star-forming knots,
  dark dust lanes; the Milky Way's bar; Andromeda's big bright middle, dusty ring and two small companions),
  and the crash: a "restricted" simulation in the classic Toomre & Toomre way (each galaxy's dark matter
  halo pulls; the two centres slow down by friction when they overlap and merge; every star just follows
  the pull of both). The sizes are real (kiloparsecs). Stars never touch each other, as in reality.
- `src/pixelpass.js`: the galaxies add up light in their own picture, which is stepped into a few tones
  with a dither (pixel art), dimmed by dust, and only drawn where the sky shows.
- `src/land.js`: blocky hills (soil columns with grass caps, finer close by), pine trees, bushes, a cabin
  with a warm lit window, a blue haze in dithered steps so the hills stand in layers.
- `src/space.js`: real background stars (points) and the faint Milky Way band.
- `src/sheets.js`: the model sheets (`sh tools/sheetcheck.sh`).

## Run it

In a cloud session: `npm install --no-save three@0.170 @fontsource/press-start-2p` (Chromium and Playwright
are already installed). On a Mac: Node 20+, `brew install ffmpeg`, `npm install`, `npx playwright install chromium`.

- `npm run sheets` - model sheets into `out/sheets/`
- `node tools/render.js at 1.2 5` - stills at any time
- `npm run all` - music, video (`out/final.mp4`, and `out/final-no-music.mp4` with effects only), checks
- A 25 s final render takes about 4 minutes (the crash simulation runs as the frames are drawn).

## Checks done on the draft

- `tools/check.js`: 1080x1920, h264 High yuv420p, 30 fps, 25.00 s, AAC stereo; true peak -1.9 dBFS, -12.4 LUFS;
  no full-screen flashes over the limit; no large red areas. The effects-only copy is -20 LUFS.
- The last frame runs straight into the first (the loop joins with no jump).
- Stills of every second and strips of frames at every cut were looked at.
- `tools/flicker.py` counts are high wherever stars genuinely move (the crash, the camera pull-back); in the
  still night-sky shots a few hundred pixels of the galaxy twinkle as it slowly grows (single-pixel stars).
- Final (16 Dec 2026): all `tools/check.js` checks pass again (0 full-screen flashes, -12.4 LUFS, peak -1.9 dBFS);
  stills across the whole video checked for overlaps; the wide shot's slow push adds a little galaxy-dot shimmer
  (flicker counts 200 to 1,150 there, lower than the crash).
- Not checked: the music has never been listened to by ear.

## Music

Vast, eerie deep space (the person asked for "space" or "eerie" music), no drum kit: a huge slow drone in D,
sub-bass swells (with their octave so phones can hear them), wide pads changing chord about every 5 seconds,
distant metallic shimmer, soft low pulses on the cuts, a rumble that builds through the crash, a near-silent
held breath before the reveal, one huge low hit on "IN ABOUT 4.5 BILLION YEARS" and an unresolved note
hanging under "...OR MAYBE NEVER". Quiet parts are lifted (`MUSIC_LEVEL` in `tools/music.js`).
