# The Milky Way and Andromeda crash (pixel-art explainer)

A ~25-second vertical video (1080x1920, 30 fps), made entirely by code in the same chunky pixel-art
style as the rest of the series. The hook withholds **when** the crash happens; the answer is the
payoff near the end, with the 2025 twist that it may never happen at all.

**Status: checkpoint 1 (style stills / model sheets).** Nothing is in `instagram-ready/` yet.

## Story (plan, ~25 s, 96 BPM, 10 bars)

| Time | Shows |
| --- | --- |
| 0-2.5 s | Andromeda filling the night sky over blocky wooded hills and a cabin, already growing. Title "A GIANT GALAXY IS HEADING FOR US" (0.07 s, "US" on the big red plate), big yellow hook plate "WILL IT HIT?" (0.62 s). No time given; the ending answers the question. |
| 2.5-7.5 s | 1 HOW FAR, HOW FAST? Speed counter (km/h) while the camera pulls out from the Milky Way to show both galaxies at true distance. |
| 7.5-13.75 s | 2 THE CRASH: "FAST FORWARD ???" - the simulation: first pass, tidal tails, falling back, one big galaxy. Two stars glide past each other with a gap counter: "ALMOST NONE COLLIDE". |
| 13.75-18.75 s | 3 YOUR NIGHT SKY: the same hills, the sky changing ("??? YEARS LATER"). |
| 18.75-22.5 s | The reveal: the year counter spins up, "IN ABOUT 4.5 BILLION YEARS", then the stamp "...OR MAYBE NEVER" (2025 study: 50/50). |
| 22.5-25 s | "WOULD YOU WANT TO SEE IT?" with an arrow, then back to the opening (loop). |

## Facts used (typical rounded figures; re-check on posting day)

| Claim on screen | Source |
| --- | --- |
| Andromeda is about 2.5 million light-years away | NASA, "NASA's Hubble Shows Milky Way is Destined for Head-on Collision" (31 May 2012): "now 2.5 million light-years away" |
| It is coming towards us at about 400,000 km/h (about 110 km/s) | Same NASA article: "about 250,000 miles per hour" (= about 400,000 km/h) |
| The long-quoted answer: a crash in about 4.5 billion years | ESA/Hubble release heic2508 (2 June 2025): "the long-held prediction that the Milky Way galaxy will collide with the Andromeda galaxy in about 4.5 billion years" (NASA 2012 said about 4 billion years to the encounter, merged about 2 billion years later) |
| New 2025 study: only about a 50/50 chance they merge in the next 10 billion years | ESA/Hubble heic2508; Sawala et al., *Nature Astronomy* (2 June 2025), using Hubble and Gaia data. A head-on crash in only 4-5 billion years: about 2% |
| Stars almost never hit each other | NASA 2012: "stars inside each galaxy are so far apart that they will not collide with other stars" |
| The night sky would change (star birth, a huge glow) | NASA 2012 illustration captions ("the sky is ablaze with new star formation"); ESA 2025: a merger "would trigger a firestorm of star birth" |
| Gap between stars near the Sun: about 4 light-years | The nearest star is about 4.2 light-years away |

Notes for honesty: the night-sky pictures are illustrations (the sky drawn the way the NASA artwork shows
it). The ESA release also notes the Sun will likely burn out in about 5 billion years.

**Re-check on posting day**: the 2025 result is recent; search for any newer study before posting.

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
- `npm run all` - music, video, checks (after checkpoint 2)
