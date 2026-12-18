# POV: you stay awake for 72 hours (POV series, sequel to "1 hour sleep")

A 19 s vertical video (1080x1920, 30 fps) seen through your own eyes, built from `pov-1-hour-sleep/` (same flat,
hands, phone, soft blocky look and plain subtitles). You try to stay awake for three days. It gets funny, then a
little unsettling (never gory): an energy drink and shaking hands, a missed cup and a microsleep, breathing walls
and a shadow that looks at you, and finally a calm chat with the desk lamp, which waves back, with a short "DON'T TRY THIS 😵" sticker on that
moment. No end card: it ends about 2 s after the lamp waves and fades straight back into the first frame (it loops).
The question ("How long have you stayed up?") goes in the caption and pinned comment.

Not medical advice: the only advice is the short "don't try this" at the end. The facts on screen are general,
commonly cited findings, rounded (sources below).

## Story

| Time | Scene | On screen |
| --- | --- | --- |
| 0-1 s | HOUR 1. Bedroom at night, the desk lamp on the bedside table, your phone's "awake for" counter ticks 00:59:58, 00:59:59 and flips to HOUR 1. | Title "POV: you stay awake for 72 hours" (from frame 0). |
| 1-6 s | HOUR 12. Kitchen, daylight. Grab a ZAP energy drink (made-up brand), crack it, drink, put it down. Quick eye darts, a little screen jitter, your hand held up shaking, fingers drumming. | "Hour 12. I feel AMAZING." / "My hands are shaking. It's fine." |
| 6-11 s | HOUR 24. Evening. The room wobbles, double vision; your hand closes on the air in front of the cup. Fact card. Then a microsleep: a slow fade to black (0.55 s fully dark), a slow fade back, a jolt. | "FOLLOW FOR MORE" tag (8.0-10.5 s, top-left, about halfway); "Just… grab… the cup." / "…how did I miss the cup?" / fact / MICROSLEEP label / "Wait… was I asleep?" |
| 11-16 s | HOUR 48. Night. The phone's digits melt (and the corner counter's); the walls breathe in and out; in the phone's cold light the lamp's shadow on the wall slowly lifts its head and turns to look at you while the real lamp stays still. Fact card. | "Are the walls… breathing?" / "That shadow is looking at me." / fact |
| 16-19 s | HOUR 72. The lamp is on. You wave a calm "hi"; the lamp turns to you and **waves back at 16.7 s** (payoff), like an arm: base still, upper arm swinging, shade tipping. From 18.7 s the first shot fades in (loop). | "Hey, lamp. Rough week?"; "DON'T TRY THIS 😵" sticker 17.45-18.65 s |

Why no end card: on the posted POV reels, viewers stayed until the punchline and then nearly all left during the
last ~5 s message card (see "Learned from posted POVs" in `EXPLAINER-VIDEOS.md`). The first draft had a 4 s end
card ("DON'T TRY THIS 😵 / HOW LONG HAVE YOU STAYED UP? 👇"); it was cut in fix round 2.

Rules kept: strictly first person (no face, no mirrors or reflections: the dark phone screen is always lit);
no words right of x 950 or below y 1574 (checked on every frame); no flashes: every change to black is a slow fade
(check: 0 flashes; the cut into hour 72 dips slightly so it is not a brightness jump); effects only, no music (the song is added in Instagram).

## Facts on screen and their sources

| On screen | Based on |
| --- | --- |
| About 24 hours awake can slow your reactions as much as being drunk. | Dawson & Reid (1997), *Nature* 388: 235, "Fatigue, alcohol and performance impairment" (https://www.nature.com/articles/40775): after about 24 h awake, performance on a hand-eye task was about the same as at a blood alcohol level of 0.10%. Williamson & Feyer (2000), *Occupational and Environmental Medicine* 57: 649-655 (https://pmc.ncbi.nlm.nih.gov/articles/PMC1739867): 17-19 h awake was like 0.05%. |
| MICROSLEEP: a few seconds of sleep you don't even notice. | Sleep Foundation, "Microsleep" (https://www.sleepfoundation.org/sleep-deprivation/microsleep): short sleep episodes, generally 15 seconds or less, often without the person noticing; sleep loss is the main cause. Cleveland Clinic gives up to about 30 s. "A few seconds" is the rounded, typical figure. |
| After 2-3 days awake, many people start seeing things that aren't there. | Waters, Chiu, Atkinson & Blom (2018), *Frontiers in Psychiatry* 9: 303, "Severe Sleep Deprivation Causes Hallucinations and a Gradual Progression Toward Psychosis With Increasing Time Awake" (https://pmc.ncbi.nlm.nih.gov/articles/PMC6048360): a review of 21 studies (760 people); perceptual distortions start within 24-48 h, complex hallucinations after 48-90 h; vision was affected in 90% of the studies. |

These are typical, rounded figures; people differ. Everything else (the waving lamp, the shadow, the melting
digits, the ZAP can) is made up for fun. Checked 17 Dec 2026.

## Sound (no voice, no music)

`tools/sound.js` makes every effect from maths (no samples): a phone tick and a bright blip when the counter flips;
a whoosh and racing clock ticks at every time jump; the can (grab, crack and hiss, fizz, three gulps, the clink);
a fast heartbeat and drumming fingers at hour 12; a wobbly low drone and a "whiff" for the missed cup at hour 24;
the microsleep (everything sinks to near silence with a slow heartbeat, then a gasp and a jolt); the walls
breathing (air in and out, in time with the picture), a low drone, dripping "bloops" for the melting digits and a
creak and a beating tone for the shadow at hour 48; the lamp creaking awake, squeaking as it waves and a happy
little blip at hour 72; two a soft pop for the "don't try this" sticker. Levelled to about -21 LUFS so a song added in Instagram
sits on top. Never listened to by ear by the AI.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: scenes (hour, room, tiredness), subtitles, fact cards, microsleep label, follow tag, warning sticker, eyelids, soft fades, sound cues. |
| `src/geo.js` | Building blocks (unchanged from 1 hour sleep). |
| `src/flat.js` | The flat. New here: `buildLamp()` (the waving lamp) and an invisible "shadow twin" lamp that only casts a shadow; the bedroom walls that breathe; the phone's cold spot light. |
| `src/hands.js` | Arms, hands and props; new: the ZAP can. |
| `src/shots.js` | What happens at time t in each hour (`h1`, `h12`, `h24`, `h48`, `h72`) and how tired the picture looks. |
| `src/stage.js` | Puts a shot onto the 3D world; poses both lamps; draws the phone's "awake for" counter (with melting digits). |
| `src/frame.js` | One frame: 3D render, colour drift, breathing zoom, jitter, wobble, double vision, glow, blurry edges, dark corners, eyelids, fades; title, hour counter, follow tag, fact cards, subtitles, microsleep label, warning sticker, loop fade. |
| `src/kit.js` | Helpers, the safe-area recorder, `melt()` (columns that sag and drip). |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final` (muxes `out/sound.wav` into `out/final.mp4`), `safe` (safe-area check). |
| `tools/sound.js` | All the sound effects; writes `out/sound.wav`. |
| `tools/check.js` | Format, loudness, flashes. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 6 minutes)
    node tools/render.js safe       # words clear of Instagram's buttons, every frame
    node tools/check.js             # format, loudness, flashes
