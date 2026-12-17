# POV: you train upper body every day for a year, no rest days (POV series)

A ~26 s vertical video (1080x1920, 30 fps) seen through your own eyes in a simple blocky gym. Built from
`pov-1-hour-sleep/` (same soft blocky 3D look, hands and subtitles) with the newer tools from
`pov-noise-downstairs/` (safe-area check, follow tag, effects-only sound).

Funny with a clear message: **rest days and leg day matter**. Not fitness advice; the facts on screen are
general, commonly cited findings (sources below). The day-365 body is a cartoon exaggeration, and says so.

## Story

| Time | Scene | On screen |
| --- | --- | --- |
| 0-2.3 s | Day 1. Lying on the bench, your hands grab the bar and push. Title. | "No rest days. No leg day. Let's GO." |
| 2.3-5.4 s | Day 9 to month 1: pull-ups, then curls looking down at your arm. The counter races; arms visibly bigger. | "Month 1… I'm getting HUGE." |
| 5.4-8.2 s | Month 3: the bench is a slow grind, shoulders and elbows throb. Fact card. | "Why does everything ache? All the time?" |
| 8.2-10.0 s | Month 3, night: awake in bed at 3 AM, arms throbbing. | "…and why can't I sleep?" |
| 10.0-12.0 s | Month 6: a sharp twinge in the shoulder mid-rep ("OVERUSE" label), bar racked. Follow tag 11-13.6 s. | "OW. My shoulder." |
| 12.0-15.0 s | Month 6: your bench graph on the whiteboard: up, flat, now DOWN. Fact card. | "Wait… I'm getting WEAKER?" |
| 15.0-20.4 s | Day 365: double-biceps flex, huge arms; look DOWN: huge chest… on tiny legs. "CHICKEN LEGS" stamp. Then your shadow on the wall, flexing, top-heavy. | "Look at these ARMS." / "…oh no." / "My legs never grew. Everything else did." |
| 20.4-24.6 s | Over the dimmed shadow: the two end lines. | "REST DAYS ARE PART OF TRAINING." / "DO YOU SKIP LEG DAY? 👇" |
| 24.6-26 s | You lie back on the bench and reach for the bar; loops to day 1. | |

## What the research changed from the first idea

1. **Training a muscle every day is not harmful by itself.** Studies that keep weekly volume equal find
   little difference between training a muscle 1, 2, 3 or more times a week. The problem in this POV is the
   combination: a *hard, all-out* session for the same muscles every day with zero rest for a year. So the
   video says "muscles grow while you rest" and "no recovery", not "training daily is bad".
2. **Gains slowing is normal for everyone** (beginner gains are fast, then taper). The video blames the
   slowdown-then-drop on the missing recovery only at month 6, when lifts actually go *down* (that part is
   overtraining / non-functional overreaching).
3. **Posture claim dropped.** The session includes pull-ups and rows, so the back is trained too; the
   "rounded shoulders" idea (upper crossed syndrome) is about push/pull imbalance and is not a formal
   diagnosis. Not worth a claim on screen.
4. **Legs do not shrink.** Walking and daily life keep them as they were; they just look tiny next to a
   much bigger upper body. Subtitle: "My legs never grew. Everything else did." The size of the day-365
   body is exaggerated for comedy (marked on screen).

## Facts on screen and their sources

| On screen | Based on |
| --- | --- |
| Muscles grow while you rest, not while you lift. | Muscle protein synthesis rises for roughly 24-48 h after a hard session and repair/growth happens in that window; ACSM's position stand recommends novices train the major muscles 2-3 days a week (ACSM 2009, *Med Sci Sports Exerc* 41: 687-708, PubMed 19204579). Frequency itself matters little when weekly volume is equal: Schoenfeld, Grgic & Krieger 2019, *J Sports Sci* 37: 1286-1295 (PubMed 30558493); Schoenfeld et al. 2016, *Sports Med* 46: 1689-1697 (PubMed 27102172). |
| Train hard with no recovery and you can get weaker, not stronger. (Also: aches, bad sleep.) | Overtraining syndrome: a drop in performance after heavy training without enough recovery, often with fatigue, sleep problems and mood changes (Kreher & Schwartz 2012, "Overtraining syndrome: a practical guide", *Sports Health* 4: 128-138, PubMed 23016079; Meeusen et al. 2013 ECSS/ACSM joint consensus, *Med Sci Sports Exerc* 45: 186-205). Evidence on full OTS is thin and it is rare (Grandou et al. 2022 systematic review, PubMed 35320774), so the video says "can". |
| "OVERUSE" at the shoulder twinge | Rotator cuff tendinopathy is the most common complaint in recreational lifters with bench-press shoulder pain (Noteboom et al. 2024, *Front Physiol* 15: 1393235, PubMed 38974522); about a third of weightlifting injuries are at the shoulder (Aasa et al. 2017 review, PMC5895929). Elbow tendon pain (golfer's elbow) from heavy curls with little rest: Mayo Clinic, HSS patient pages. |
| Month 1 big gains, then slowing | Early strength gains are largely the nervous system learning; muscle growth is fastest in the first months and then slows (general finding; e.g. ACSM 2009). |
| Legs never grew | Muscles that are not trained keep roughly their everyday size; they do not vanish. The "chicken legs" look is the contrast. |

Everything else (the numbers on the whiteboard, the times, the cartoon body) is made up for fun.
All figures are typical, simplified ones.

## Rules kept

No face anywhere (no mirrors in the gym, no reflections; the shadow has a head shape but no face). No
real brands on equipment. No words in the right 12% or bottom 18% (`node tools/render.js safe`). At most
3 full-screen flashes a second (`tools/check.js`). Sound effects only, synthesised; the song is added in
Instagram.

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/render.js at 9 12.8  # any moments
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4
    node tools/render.js safe       # words clear of Instagram's buttons
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`.
