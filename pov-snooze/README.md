# POV: you hit snooze 3 times every morning (POV series #3)

A 25 s vertical video (1080x1920, 30 fps), the sequel to "POV: you only slept 1 hour a night". Built from that
project's room, hands, phone, look and subtitles. You lie in bed with your head on the pillow; the phone on the
bedside table rings and your hand slams the big SNOOZE button, three times, each quicker. Then the same morning
repeats every day: a year, then 65 years, race past the window while a counter in the corner adds up the
snoozed time. It stops dead on "8 MONTHS OF YOUR LIFE". Next morning the alarm rings again, the question
appears, and the hand slams snooze straight into frame 1, so the video loops.

Funny, not preachy. The numbers are simple arithmetic on rounded inputs (below).

## The maths (rounded on screen)

| Step | Working | On screen |
| --- | --- | --- |
| A day | 3 snoozes x 5 minutes | 15 MIN A DAY |
| A year | 15 min x 365 = 5,475 min = 91.25 hours = 3.8 days | 91 HOURS A YEAR, = nearly 4 DAYS |
| A life | 91.25 h x 65 years = 5,931 h = 247 days = about 8.1 months | counter ends on +247 DAYS, then 8 MONTHS OF YOUR LIFE |

It assumes a 5-minute snooze, as the brief asked. Many phones snooze for 9 or 10 minutes, which would make the
total bigger. "65 years" is roughly an adult lifetime of mornings (say from 15 to 80).

## Story

| Time | What happens | Subtitle / words |
| --- | --- | --- |
| 0-1.2 s | Title. Alarm blaring, the phone buzzing on the table; your hand comes down and slams SNOOZE (frame 0 is mid-swing). A "+5 MIN" pops up; the counter starts. | Five more minutes. |
| 1.2-3.4 s | Eyes shut (zzz, a little snore), the alarm again at 7:05, eyes snap open, slam: +10 MIN. | Five more… |
| 3.4-5.3 s | Shut, the alarm at 7:10, eyes only half open, a lazy quick slam: +15 MIN. | …five. |
| 5.3-8 s | Eyes open by themselves: 7:15, "Snoozed 3×". | Only 15 minutes. No big deal. |
| 8-11 s | The same morning every day: the hand slaps snooze faster and faster, then just holds it. Outside: days and nights, Christmas lights, a snowman, New Year fireworks, spring blossom, a birthday, summer, autumn, Halloween pumpkins. The counter adds up minutes, then hours, with the date. | 15 MIN A DAY |
| 11-12.2 s | One year later, same morning: it holds for a beat. | 91 HOURS A YEAR, = nearly 4 DAYS |
| 12.2-15.7 s | 64 more years race past: the tree grows, a city of towers goes up (with cranes), the houses are repainted, new cars, the plant on the sill grows. The counter switches to days and the year. | for 65 YEARS; …wait. How much is that? |
| 15.7-22 s | A dead stop; you sit up. The room dims: 8 MONTHS OF YOUR LIFE, eight calendar pages fill in one by one. | I could have done SO much. / Okay. Tomorrow I'm getting up. |
| 22-25 s | Next morning: the alarm rings again. HOW MANY TIMES DO YOU SNOOZE? 👇 The hand rises… and the loop slams it down on frame 0. | |

Words stay out of the right 12% and the bottom 18% of the frame (Instagram's buttons and caption). Your face is
never shown: there are no mirrors, and the window shows only the street.

## Sound (effects only, no music)

The song is added in Instagram, so `tools/sound.js` makes only effects, from maths (no samples, no voice): the
alarm beeps and the phone rattling on the wooden table, the arm swish, slams (thud, wooden knock, phone clatter),
a "+5 MIN" pling, the duvet rustle, small snores, the phone's note at 7:15, a fast-forward whir that rises with the
speed, counter ticks, sleigh bells at Christmas, pops at New Year, a whoosh each decade, tape-stop brakes, hits on
each call-out, a big low boom and rumble on "8 MONTHS", paper flicks and rising plings for the calendar pages, a
slow clock ticking, a swoosh for the question. The alarm is worked out in loop time so the end runs into the start.
Levelled to about -19 LUFS (true peak well under -1 dBFS) so the song sits on top, like the race car video.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: the three snoozes, eyelids, the time-lapse speed (`daysAt`), call-outs, reveal, question, subtitles. |
| `src/flat.js` | The bedroom from the 1-hour-sleep video, rearranged: bedside table and window right by your pillow. |
| `src/outside.js` | The view out of the window, painted every frame from a calendar: sun and moon, seasons, holidays, the city growing over 65 years. When many days pass in one frame it blends several moments (like a camera shutter), so days and nights smear instead of strobing. |
| `src/hands.js` | Your hoodie arm and blocky hand, and the phone (a bit bigger than before so SNOOZE reads). |
| `src/shots.js` | What happens at time t: camera, hand slams (rest, lift, slam, hold), phone pose and screen state, lights. |
| `src/stage.js` | Puts a shot onto the 3D world; draws the phone's screen. |
| `src/frame.js` | One frame: render, soft glow, sleepy blur, dark corners, eyelids, then title, counter, call-outs, reveal, question, subtitles. |
| `src/stills.js` | Checkpoint stills (`npm run stills`). |
| `tools/render.js` | `stills`, `at <t...>`, `preview`, `final` (muxes `out/sound.wav` into `out/final.mp4`), `sound`. |
| `tools/sound.js` | All the effects; writes `out/sound.wav`. |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes; flicker. |
| `tools/instagram.js` | After approval only: copies the video and a cover into `../instagram-ready/`. |

## Set-up

In a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there).
On a Mac: Node 20+, `brew install ffmpeg`, `npm install --no-save three@0.170 playwright`, `npx playwright install chromium`.

    node tools/render.js stills     # checkpoint stills in out/stills/
    node tools/sound.js             # out/sound.wav
    node tools/render.js final      # out/final.mp4 (about 10 minutes)
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), copied into `assets/`. The 👇 is drawn with the system's Noto Color Emoji
font (SIL Open Font License 1.1).
