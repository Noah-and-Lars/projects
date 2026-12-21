# Instagram-ready videos

Finished videos, ready to upload as Reels. Nothing in here is a draft or a
working file: if a video is in this folder, it can be posted as it is.

| File | Length | Cover picture |
| --- | --- | --- |
| `how-does-an-electric-toothbrush-work.mp4` | 32 s | `how-does-an-electric-toothbrush-work-cover.png` |
| `how-does-a-robot-vacuum-work.mp4` | 40 s | `how-does-a-robot-vacuum-work-cover.png` |
| `what-happens-when-you-tap.mp4` | 40 s | `what-happens-when-you-tap-cover.png` |
| `hired-to-break-in-red-team.mp4` | 40 s | `hired-to-break-in-red-team-cover.png` |
| `who-gives-the-orders-scp-foundation.mp4` | 2 min 12 s | `who-gives-the-orders-scp-foundation-cover.png` |
| `a-star-in-a-bottle.mp4` | 54 s | `a-star-in-a-bottle-cover.png` |
| `chernobyl-today-part-1.mp4` | 45 s | `chernobyl-today-part-1-cover.png` |
| `chernobyl-today-part-2.mp4` | 51 s | `chernobyl-today-part-2-cover.png` |
| `how-a-microwave-heats-food.mp4` | 40 s | `how-a-microwave-heats-food-cover.png` |
| `the-farthest-thing-weve-ever-sent-voyager-1.mp4` | 45 s | `the-farthest-thing-weve-ever-sent-voyager-1-cover.png` |
| `machines-at-full-power-2-race-car.mp4` | 26 s | `machines-at-full-power-2-race-car-cover.png` |
| `pov-launch-day.mp4` | 32 s | `pov-launch-day-cover.png` |
| `how-a-hard-drive-works.mp4` | 24 s | `how-a-hard-drive-works-cover.png` |
| `pov-1-hour-sleep.mp4` (+ `pov-1-hour-sleep-effects-only.mp4`) | 26 s | `pov-1-hour-sleep-cover.png` |
| `what-happens-when-you-tap-your-card.mp4` | 24 s | `what-happens-when-you-tap-your-card-cover.png` |
| `how-does-face-unlock-work.mp4` | 24 s | `how-does-face-unlock-work-cover.png` |
| `opposite-ends-of-the-universe-entanglement.mp4` (+ `-no-music.mp4`) | 25 s | `opposite-ends-of-the-universe-entanglement-cover.png` |
| `a-giant-galaxy-is-heading-for-us.mp4` (+ `-no-music.mp4`) | 25 s | `a-giant-galaxy-is-heading-for-us-cover.png` |
| `pov-snooze.mp4` (sound effects only: add a song in Instagram) | 25 s | `pov-snooze-cover.png` |
| `pov-upper-body-year.mp4` (sound effects only: add a song in Instagram) | 26 s | `pov-upper-body-year-cover.png` |
| `pov-energy-drinks.mp4` (sound effects only: add a song in Instagram; health facts, see its README) | 24 s | `pov-energy-drinks-cover.png` |
| `pov-1000-pushups.mp4` (sound effects only: add a song in Instagram; caption in `pov-1000-pushups-CAPTION.md`) | 18 s | `pov-1000-pushups-cover.png` |
| `machines-at-full-power-3-sls-rocket.mp4` (sound effects only: add a song in Instagram) | 29 s | `machines-at-full-power-3-sls-rocket-cover.png` |

Every video here is 1080x1920 (9:16), 30 frames a second, MP4 with H.264
picture and AAC stereo sound, which is what Instagram asks for. Each one loops
back into its own first shot. (The Chernobyl series is three parts posted on different days;
parts 1 and 2 end on a "coming soon" card and then cut back to the opening.)

To add or refresh a video, run `npm run instagram` inside its project folder
(`robot-vacuum-explainer/`, `smartphone-explainer/`, `red-team-explainer/`, `fusion-reactor-explainer/`, `chernobyl-today-explainer/`, `microwave-explainer/`, `voyager-explainer/`, `race-car-hard-edit/`, `pov-launch-day/`, `hard-drive-explainer/`, `pov-1-hour-sleep/`, `card-tap-explainer/` (`node tools/instagram.js`), `face-unlock-explainer/`, `entanglement-explainer/` (`node tools/instagram.js`), `galaxy-collision-explainer/` (`node tools/instagram.js`), `pov-snooze/` (`node tools/instagram.js`), `pov-upper-body-year/` (`node tools/instagram.js`), `pov-energy-drinks/` (`node tools/instagram.js`), `pov-never-outside/` (`node tools/instagram.js`)).
The galaxy video is posted (16 Dec 2026). The upper body POV is posted on Instagram and YouTube Shorts (18 Dec 2026). The energy drinks POV is posted on Instagram (18 Dec 2026). The Voyager video's distance must be re-checked on posting day (see `voyager-explainer/README.md`).
The toothbrush video was copied in by hand.
The SLS rocket video (`sls-hard-edit/`, approved 19 Dec 2026) was copied in by hand from the render PC; caption and pinned
comment in `sls-hard-edit/CAPTION.md`, YouTube Shorts text in `sls-hard-edit/YOUTUBE.md`. Sound effects only: add a song.
The race car video (`race-car-hard-edit/`) has **sound effects only**: add the song "addiction (Slowed)" (LONOWN, Asenssia) in the app and keep Instagram's default selection (see `race-car-hard-edit/CAPTION.md`).

The SCP Foundation video is released under Creative Commons BY-SA 3.0 and its
caption must carry the credit line given in `scp-foundation-explainer/README.md`.
To refresh it, run `npm run instagram` inside `scp-foundation-explainer/`.

The videos themselves are not stored in git (they are large); only this note is.

The Chernobyl series names real countries. Its facts were checked on 13 December 2026:
re-check the list in `chernobyl-today-explainer/README.md` on the day each part is posted.

The POV launch day video (`pov-launch-day/`) has its own synthesised sound (no song); caption in `pov-launch-day/CAPTION.md`.
`pov-launch-day-no-beeps.mp4` is the same video without the radio beeps and murmur. Its loop is a deliberate hard cut from the black end card back to liftoff.
The never-go-outside POV (`pov-never-outside/`) was approved on 19 Dec 2026; caption and pinned comment in `pov-never-outside-CAPTION.md`, YouTube Shorts text in `pov-never-outside-YOUTUBE.md`. Sound effects only: add a song.
