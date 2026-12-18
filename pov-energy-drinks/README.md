# POV: you only drink energy drinks for 3 months (POV series)

A 24 s vertical video (1080x1920, 30 fps), first person, in the same soft blocky 3D flat as `pov-1-hour-sleep/`.
You live on nothing but energy drinks for three months, then stop, and we see the month after.
**Health content: it must read as "this would wreck you", never as a challenge.** "Don't try this" is on screen.
No real brands: the cans are plain and made up. Not medical advice.

## Story

| Time | Scene | On screen |
| --- | --- | --- |
| 0-1.6 s | The fridge door swings open: every shelf is packed with cans. Your hand grabs the first one. | Title "POV: you only drink energy drinks for 3 months" |
| 0-6 s | DAY 1: grab, "pssht", gulp, toss, again; from 3.2 s a time-lapse while the counter races to 18. You grab a 19th. | Counter "DAY 1, n cans"; stamp "18 CANS A DAY, just to get a day's 2,000 kcal" (4.25 s); "Who needs food? I feel amazing!" |
| 6-11 s | WEEK 2: lying in bed at 4:12 AM (phone: "Sleep: 0 h 0 min"), shaking hands, a can in the other hand, the picture pulses with a hard fast heartbeat. | Card: "1,440 mg caffeine a day / 3.6x the safe limit (400 mg) / 18 small cans x 80 mg each" |
| 11-16 s | MONTH 3: brushing at the steamed-up mirror (a frowny face in the fog), a sharp "zing" and a wince; you look at your thin forearm. | "FOLLOW FOR MORE" tag 12.0-14.6 s; card "490 g of sugar / 16x the daily max (30 g) / 0 g protein: your body breaks down muscle" (13.3 s) |
| 16-17 s | YOU STOP: the last can drops into an overflowing bin. | "That's it. I'm done." |
| 17-18.8 s | DAY 1 after: lying in bed, hand on your forehead, the picture throbs (blur, darker red edges). | Card "Caffeine withdrawal: headaches and tiredness for about 2 to 9 days" |
| 18.8-20.3 s | WEEK 1 after: still in bed at 2:47 PM, eyes heavy, a long blink. | "So tired… I sleep all day." |
| 20.3-24 s | MONTH 1 after: sunny kitchen, an apple instead of a can (two bites). | Card ticks in: Sleep back / Energy back / Muscle slowly rebuilding / Teeth: enamel never grows back (21.45 s, the punchline) |
| 22.35-24 s | The warning slams in over the same shot and stays to the loop, then the video cuts straight back to frame 0. | "DON'T TRY THIS." / "Doctors warn this much caffeine can put you in hospital." |

No end card (draft 2 had a 5 s one): posted reels lost nearly all viewers during end cards, so the video ends about
2.5 s after the punchline. The question "How many do you drink a day? 👇" goes in the caption and the pinned comment.

The biggest number (16x the sugar limit) lands at 13.3 s, before the 15-17 s point where viewers drop.

## Style

Copied from `pov-1-hour-sleep/` (the account's best reel): soft blocky low-poly 3D (three.js), first person, the
same flat (kitchen, bedroom, bathroom), the same hands and phone, plain Inter subtitles and white fact cards.
New: a made-up slim 250 ml can (three colour designs with a lightning bolt, **no name or brand**), a fridge packed
with about 170 of them, a bin overflowing with empties, cans on the bedroom floor. Hoodie sleeves are pushed up so
the bare forearms show; they get about 40% thinner by month 3 (shown, and said in the subtitle). Strictly first
person: no face anywhere (the bathroom mirror is steamed up). No words in the right 12% or bottom 18% (checked on
every frame with `node tools/render.js safe`). No full-screen flashes.

## Sound (no music, no voice)

`tools/sound.js` makes every effect from maths: fridge seal and hum, a ring-pull "pssht", gulps and a tossed-can
clink for every can (a blur of them in the time-lapse), counter blips, the stamp thud, a hard fast heartbeat
(112 a minute) and a ticking clock at 4 AM, brushing and a sharp tooth "zing", the can clattering into the bin, a
throbbing headache (72 a minute) with faint ringing, slow breathing, birds, an apple crunch, soft pops as the
"1 month later" list ticks in, and thuds on the end card. Levelled to about -21 LUFS so the song added in
Instagram sits on top.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes, can cycles and the counter, subtitles, stamp, fact cards, follow tag, end card, eyelids, sound cues. |
| `src/geo.js` | Building blocks (materials, bevelled blocks, painted textures). |
| `src/flat.js` | The three rooms, the made-up can (`canMesh`), the packed fridge (`fridgeCanPos`), the bin, the apple. |
| `src/hands.js` | Arms (sleeves pushed up, forearms that thin), hands, and what they hold: phone, cans, toothbrush, apple. |
| `src/shots.js` | What happens at time t: camera, hands, trembling, which cans are gone, lights, picture effects. |
| `src/stage.js` | Puts a shot onto the 3D world; draws the phone screen. |
| `src/frame.js` | One frame: render, effects (headache throb), then title, counter, stamp, cards, follow tag, subtitles, end card. |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final`, `safe`, `sound`. |
| `tools/sound.js` | All sound effects, written to `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 6-8 minutes)
    node tools/render.js safe       # words stay out of Instagram's button areas
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`. Emoji: Noto Color Emoji (system font, OFL).

## Research (checked before building)

The numbers on screen are typical, rounded figures for a **small 250 ml can**. Real cans vary a lot (many are
473-500 ml with 150-200 mg of caffeine); the small can is used because it is the common reference size in the
European and UK sources.

### The maths

| | Per can (250 ml) | 18 cans a day |
| --- | --- | --- |
| Energy | about 110 kcal | about 2,000 kcal (an average woman's daily needs; a man's is about 2,500, i.e. 23 cans) |
| Caffeine | about 80 mg | **about 1,440 mg** = 3.6x the 400 mg a day that health authorities say is fine for most healthy adults |
| Sugar | about 27 g | **about 490 g** = 16x the NHS maximum of 30 g of free sugars a day |
| Protein, fat, fibre | 0 g | 0 g |
| Liquid | 250 ml | 4.5 litres |

So "18 cans a day" is the minimum to get a day's energy for an average adult, which matches the brief's "18+".

### Each claim and its source

| Claim (as used in the video) | Verdict | Source |
| --- | --- | --- |
| A typical 250 ml can has about 80 mg caffeine | Correct | EFSA (2015) caffeine opinion, as summarised by Germany's BfR: "a 250 ml can of energy drink ... about 80 mg". BfR FAQ on caffeine and energy drinks (bfr.bund.de). |
| ... about 27 g sugar and about 110 kcal | Correct (typical sugared can) | Irish product survey (PMC10261256) lists a 250 ml can at 110 kcal and 27 g sugar; French food agency ANSES: 250 ml holds about 27.5-30 g sugar (review, PMC9735529). |
| Adults need about 2,000 (women) / 2,500 (men) kcal a day | Correct (averages) | NHS, "What should my daily intake of calories be?" |
| 400 mg caffeine a day is the commonly quoted limit for healthy adults | Correct, with care: it is the amount "not generally associated with dangerous, negative effects", not a hard line; people vary | US FDA, "Spilling the Beans: How Much Caffeine is Too Much?"; EFSA (2015); UK FSA. |
| 1,400 mg a day is 3.5x the limit | **Corrected: 18 x 80 = 1,440 mg = 3.6x** | Maths from the rows above. |
| Too much caffeine: racing heart, jitters, anxiety, poor sleep | Correct | FDA page above lists insomnia, jitters, anxiousness, fast heart rate, upset stomach, nausea, headache. |
| "Doctors warn it could put you in hospital" | **Supported, worded carefully** | FDA: toxic effects such as seizures can be seen with *rapid* intake of about 1,200 mg (our daily total is above that, though spread over a day). SAMHSA DAWN report (2014): US emergency visits involving energy drinks doubled from about 10,000 (2007) to 21,000 (2011); about 1 in 10 led to a hospital stay. Reviews of case reports (Frontiers in Cardiovascular Medicine 2021; Am J Cardiol 2014) describe heart rhythm problems after heavy use; these are case reports, so they show a link, not proof for every person. |
| No protein, fat or fibre, so muscle loss and missing nutrients | Correct, with one correction: many energy drinks **do** contain added B vitamins, so "no vitamins at all" would be wrong. Missing: protein, fat (incl. essential fats), fibre, iron, calcium and most other vitamins and minerals | Harvard Health on protein and muscle; reviews of muscle protein balance (PMC3648712): when protein is short the body takes amino acids from muscle. |
| Sugar and acid damage tooth enamel | Correct | Jain et al. (2012), *General Dentistry*: energy drinks removed far more enamel than sports drinks (reported by NPR); in vitro study 2021 (PMC8601704): all energy drinks tested were erosive. |
| Enamel damage doesn't grow back | Correct | American Dental Association spokesperson (via WebMD): enamel has no living cells, so erosion can't be repaired by the body; dentists can only cover it (bonding, crowns). |
| After stopping: withdrawal headache and tiredness for days | Correct | Juliano & Griffiths (2004), *Psychopharmacology* 176: 1-29 (review of 57 studies): symptoms start 12-24 h after the last dose, peak at 20-51 h, last 2-9 days; headache, tiredness/drowsiness, low mood, poor concentration, flu-like feelings; worse at higher doses. |
| "WEEK 1 after: sleeping 14 hours" | **Changed**: no source gives a number of hours. Shown instead as "so tired, sleeping a lot", which matches the withdrawal research. |
| "MONTH 1 after: sleep back, energy back" | Reasonable: withdrawal is over within about 2 weeks and sleep improves without caffeine. **Muscle comes back only slowly** with food and exercise, so the video says "getting stronger again", not "back to normal". |

### What the video deliberately does not claim

- No diabetes, kidney, or weight-change claims for 3 months (not well supported for this time frame).
- No scurvy / vitamin C claim (some energy drinks add vitamin C; it depends on the can).
- No death, no gore. The hospital line is a warning, not a scene.

### Sources (links)

- FDA: https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much
- BfR (EFSA summary): https://www.bfr.bund.de/cm/349/frequently-asked-questions-on-caffeine-and-foods-containing-caffeine-including-energy-drinks.pdf
- UK Food Standards Agency caffeine guidance: https://www.food.gov.uk
- Energy drink nutrition tables: https://pmc.ncbi.nlm.nih.gov/articles/PMC10261256 and https://pmc.ncbi.nlm.nih.gov/articles/PMC9735529
- NHS calories: https://www.nhs.uk/common-health-questions/food-and-diet/what-should-my-daily-intake-of-calories-be/
- NHS sugar (30 g free sugars): https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/
- SAMHSA DAWN energy drink report: https://www.samhsa.gov/data/sites/default/files/DAWN126/DAWN126/sr126-energy-drinks-use.htm
- Cardiac case-report review: https://www.frontiersin.org/articles/10.3389/fcvm.2021.679105/full and https://pubmed.ncbi.nlm.nih.gov/24176062/
- Enamel erosion: https://www.npr.org/sections/health-shots/2012/05/02/151868879/energy-drinks-can-take-teeth-on-an-irreversible-acid-trip and https://pmc.ncbi.nlm.nih.gov/articles/PMC8601704
- Enamel doesn't regrow: https://www.webmd.com/oral-health/tooth-enamel-erosion-restoration
- Protein and muscle: https://www.health.harvard.edu/diet-and-nutrition/are-you-eating-enough-protein and https://pmc.ncbi.nlm.nih.gov/articles/PMC3648712
- Caffeine withdrawal: https://pubmed.ncbi.nlm.nih.gov/15448977/
