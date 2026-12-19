# POV: you live in a dark room with no clocks for 2 months (POV series)

An 18.8 s vertical video (1080x1920, 30 fps), first person, in blocky low-poly 3D (three.js). You live alone in a
small cave room lit only by a desk lamp, and you count the days yourself with chalk marks on the rock. A second
counter shows the real day, hidden from you, pulling ahead. Then the door opens and someone tells you the date.
**Based on a real 1962 cave experiment** (numbers below). A mystery, not horror: no injuries, no gore.

## Story

| Time | Scene | On screen |
| --- | --- | --- |
| 0-1.6 s | Black. Your finger presses the lamp switch: warm orange light on a rock wall, a desk, a notebook. | Title "POV: you live in a DARK ROOM with no clocks for 2 months" |
| 1.6-3.5 s | You lean in and chalk the first mark on the rock. | Counters: YOU THINK DAY 1 / REALLY DAY 1 (with a crossed-out eye: you can't see it). "July 16. No clocks, no sun. I'll count the days myself." |
| 3.5-8.5 s | Time-lapse: sleep (lamp off, eyes shut) and wake, one more mark each time, empty tins piling up; then the marks race. | YOU 1 -> 20, REALLY 1 -> 33. Card "NO SUN = NO RESET" (6.4 s). FOLLOW FOR MORE (7.9-10.4 s). |
| 8.5-12 s | One very long "day": your hand on the desk, your head starts to droop, the real counter moves on without you. | Card "REAL CAVE STUDY, 1972: 36 hours awake, 12 asleep… and it felt like one normal day." "Slept a bit. Just a normal day…" |
| 12-13.1 s | The weeks blur; the lamp starts to wobble (slow, never a flash). | YOU 20 -> 35, REALLY 35 -> 59 |
| 13.1-14.9 s | You count the marks with your finger, a heartbeat speeding up. | "35 marks. So it's August 20. Over halfway!" The real counter turns red at DAY 60 (14.25 s). |
| 14.9-16.8 s | A bolt clanks behind you. You turn: the steel door swings open, cold light, a researcher in a helmet. | "It's over. Time to come out." / "Today is September 14." |
| 16.75-18.8 s | The payoff over the doorway, then your eyes close and the video loops to the black first frame and the lamp click. | YOU COUNTED 35 DAYS / REALLY 60 DAYS, stamp "25 DAYS GONE" (17.15 s), "This really happened in a 1962 cave experiment." |

No end card: the video ends about 1.6 s after the stamp (posted reels lose nearly everyone during end cards).
The question for comments goes in the caption and the pinned comment.

## Look (new for this video)

Not the pastel flat of the earlier POVs: a low-poly cave (a noisy, flat-shaded ellipsoid seen from inside), one
warm desk lamp as the only light (a shadow-casting spot), deep black corners, film grain, and a cold blue-white
light only when the door opens. Words in dark plates with amber edges; subtitles plain like the other POVs (the
voice at the door in a pale plate). Strictly first person: hands and green fleece sleeves only, no mirrors, no
face. The researcher has a plain blocky face. No brands anywhere.

## Sound (no music, no real voice)

`tools/sound.js` makes everything from maths: cave room tone and drips, the lamp click and hum, chalk scratches,
soft ticks as each counter moves (warm for yours, cold for the real one), a rush in the time-lapses, finger taps
and a heartbeat while counting, a deep hit when the real count reaches 60, the bolt, the heavy door, air from
outside, a muffled synthesised murmur shaped like the two spoken lines (no words), the reveal hits. Levelled to
about -21 LUFS so the song added in Instagram sits on top.

## Code

Built from `pov-energy-drinks/` (same engine, hands, render and check tools).

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, sleeps, your count and the real count, subtitles, cards, follow tag, reveal, sound cues. |
| `src/flat.js` | The cave, desk, lamp, chalk wall (marks painted live), tins, cot, steel door, the researcher. |
| `src/hands.js` | Arms, hands and the chalk. |
| `src/shots.js` | What happens at time t: camera, hands, lamp, door, picture effects. |
| `src/stage.js` | Puts a shot onto the 3D world. |
| `src/frame.js` | One frame: render, glow, grain, eyelids, then title, counters, cards, follow tag, subtitles, reveal. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`, `safe`, `sound`. |
| `tools/sound.js` | All sound effects, written to `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker (the grain changes every frame on purpose). |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4
    node tools/render.js safe       # words stay out of Instagram's button areas
    node tools/check.js

Font: Inter (SIL Open Font License 1.1), in `assets/`.

## Research (checked before building)

| Claim (as used in the video) | Verdict | Source |
| --- | --- | --- |
| A 23-year-old went into a cave on 16 July 1962 for about two months, with no clock and no daylight | Correct (French geologist Michel Siffre, Scarasson cave, Maritime Alps, about 130 m down) | Wikipedia "Michel Siffre"; Futura Sciences (2025) |
| When the team said it was over on 14 September, his own count said 20 August | Correct, as he reported it; his count was kept in a diary | Futura Sciences; Cabinet magazine interview (2008) |
| So he counted 35 days when 60 had passed: 25 days "lost" | Maths from the dates: 16 Jul -> 20 Aug = 35 days, 16 Jul -> 14 Sep = 60 days. Some sources say he came out a few days after the 14th (63 days below); the video uses the day the team called it over. | as above |
| In a 1972 cave stay, he sometimes stayed awake about 36 hours then slept about 12, and could not tell those apart from normal days | Supported (his own account; it happened in stretches, not every "day") | Cabinet magazine interview (2008); Midnight Cave, Texas, 205 days, NASA-backed |
| Daylight resets your body clock every day; without it, it drifts | Correct. Under strict lab conditions the human clock runs on average about 24.2 h, so without light cues it slowly slides. Cave volunteers' "days" drifted further, partly because they controlled their own lamps | Czeisler et al., *Science* 284 (1999): 2177-2181; NIH NIGMS circadian rhythms fact sheet |
| A woman in a 1989 cave study also lost track of time (not on screen, for the caption only if needed) | Correct: Stefania Follini, 130 days in a New Mexico cave; she often stayed awake 20-25 h and slept about 10 h | Deseret News, 23 May 1989 |

What the video does **not** claim: no exact sleep cycle for 1962 (sources give about 24.5 h, and the loss of days
is put down to his sense of time, not a measured cycle); no health damage; no claim that this happens to everyone
at the same rate.

### Sources (links)

- https://en.wikipedia.org/wiki/Michel_Siffre
- https://www.futura-sciences.com/en/a-23-year-old-geologist-spent-two-months-in-a-cave-with-no-clock-when-they-told-him-it-was-over-he-was-sure-it-was-still-august-g1_900982/
- https://www.cabinetmagazine.org/issues/30/foer.php (Cabinet, "Caveman: An Interview with Michel Siffre")
- https://www.ecoportal.net/en/michel-siffre-spent-205-days-alone/39389/
- https://pubmed.ncbi.nlm.nih.gov/10381883/ (Czeisler et al. 1999)
- https://nigms.nih.gov/education/fact-sheets/Pages/circadian-rhythms.aspx
- https://www.deseret.com/1989/5/23/18808105/time-flies-for-woman-who-spent-4-months-in-cave
