# POV: you do 1,000 push-ups a day for a year (POV series)

An ~18.4 s vertical video (1080x1920, 30 fps) seen through your own eyes, low over your hands. Built from
`pov-energy-drinks/` (same engine, hands, subtitles, sound tools and checks), but a new look: every few
seconds the push-ups happen somewhere else, each with its own colours, and a big running total counter.
Not fitness advice; the facts are general, commonly cited figures (sources below), rounded.

## Story

| Time | Place | Counter | What happens |
| --- | --- | --- | --- |
| 0-4 s | Bedroom floor at dawn (peach, lilac) | DAY 1: 0 to 1,000 | Title. Real-speed reps, then a blur. "1,000 a day? Easy." Card: 1,000 push-ups = about 1 to 2 hours. Arms shake. |
| 4-7 s | Rainy street at night (deep blue, neon) | WEEK 3: 20,000 to 21,000 | Yellow raincoat sleeves, rain, splashes. "My arms are GROWING." |
| 7-10 s | Snowy park (white, ice blue, pine) | MONTH 3: 90,000 to 91,000 | Puffer sleeves, raw red hands, breath clouds. "My hands are raw… and I'm ALWAYS hungry." Follow tag 8-10.6 s. |
| 10-13 s | Beach at sunset (orange, pink, purple) | MONTH 6: 181,000 to 182,000 | Taped wrists, OVERUSE pain at the wrist. Card: no rest days = overuse injuries (wrists, elbows, shoulders). |
| 13-15.4 s | Airport floor (white, mint, navy) | DAY 365: to 365,000 | Travellers and a suitcase go past. "Day 365. The last one…" The total turns yellow and slams at 15.35 s. |
| 15.4-18.4 s | Airport | 365,000 | You look up: a blue whale falls straight at you through the glass roof, WHUMP onto your back (16.15 s). "= pushing the weight of 120 BLUE WHALES (each push-up moves about 50 kg)". You push it up anyway. Cut back to frame 0. |

## Facts and sources

| On screen | Check | Source |
| --- | --- | --- |
| 1,000 push-ups = about 1 to 2 hours | A very fit person has done 1,000 in about an hour; most people need longer, split into many sets. "1 to 2 hours" is a fair round range for someone doing it daily. | BarBend on a 1,000-in-one-hour attempt; Coach magazine / Medium 1,000-a-day challenge write-ups |
| Each push-up moves about 50 kg | Your hands hold about 69% of body weight at the top and 75% at the bottom of a push-up. For a 70 kg person that is about 48-53 kg. | Suprak, Dawes & Stephenson 2011, *J Strength Cond Res* 25(2): 497-503 (PubMed 20179649); Cooper Institute summary |
| 365,000 push-ups = 120 blue whales | 365,000 x 50 kg = 18,250 tonnes. The largest blue whales weigh about 150 tonnes (NOAA: at least 136 t; record about 190 t). 18,250 / 150 = about 122, rounded to 120. ("Pushing the weight" means the total load your arms pressed, added up over the year.) | NOAA Fisheries / NOAA PMEL blue whale pages; NAMMCO |
| Arms and chest grow early | Push-ups train the chest, triceps and front of the shoulders; beginners gain muscle fastest in the first months. | General training finding (e.g. ACSM 2009 position stand) |
| No rest days = overuse injuries: wrists, elbows, shoulders | Daily high-volume push-ups without recovery are linked to wrist pain (the wrist bent back under load), tendinitis (elbows, wrists, shoulders) and shoulder impingement. | HSS overuse injury page; Healthline (wrist pain and push-ups); Livestrong (push-ups and tendinitis) |
| Hungry, sore red hands | Inner thoughts, not claims: lots of extra exercise raises appetite; palms get sore on hard, cold ground. | (general) |

Everything else (the places, the cartoon whale, the arm sizes) is made up for fun.

## Rules kept

No face anywhere (no mirrors, no reflections; the whale has plain dot eyes). No brands. No words in the right
12% or bottom 18% (`node tools/render.js safe`). At most 3 full-screen flashes a second (`tools/check.js`: 2 at most).
Sound effects only, synthesised; the song is added in Instagram. Ends ~2 s after the punchline and loops.

## Set-up and commands

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/render.js at 16.4    # any moments
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 4 minutes)
    node tools/render.js safe       # words clear of Instagram's buttons
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`.
