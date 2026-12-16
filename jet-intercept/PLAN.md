# INTERCEPT (jet vs cargo plane): plan after the debate

Status: plan only, on hold until the car video is finished and the models are in the PC models folder.
Debate on 16 Dec 2026: an advocate chat attacked, a defender chat answered (2 rounds); High Command judged.
Style reference: a game trailer the person showed (style only, copy no shots). See `IDEAS.md`.

## Shot list (~25 s, 8 cuts, 750 frames, 30 fps, 1080x1920)
| # | Time | Shot |
| --- | --- | --- |
| 1 | 0-2.0 s | The C-17's tail slides close past the lens over golden cumulus; calm, engine drone. Title "INTERCEPT" by 0.5 s. |
| 2 | 2.0-4.5 s | Far camera: two fighters (fictional rust-red insignia) roar past the lens, filling at least a third of the frame, toward the distant C-17 (fictional grey-blue insignia). Must-have. |
| 3 | 4.5-8.0 s | Chase camera rolling with the lead fighter, slicing through one cloud (the only volume shot); a city far below as a CC0 aerial texture under fog (dropped if none is found). |
| 4 | 8.0-11.0 s | Under-wing close-up: the weapons bay opens (fallback: wing rail), the missile drops, its motor lights (flash 1), camera whip with motion blur. |
| 5 | 11.0-13.5 s | Wide: the hit on a wing engine (flash 2), fire and black smoke, the wing dips. No gore. |
| 6a | 13.5-16.5 s | From behind and above: the burning C-17's ramp opens and cargo pallets slide out on drogue lines. |
| 6b | 16.5-19.5 s | Wide: three cargo parachutes bloom one by one, boxes swaying under them. |
| 7 | 19.5-25.0 s | The C-17 noses down and sinks into the clouds trailing smoke (a white cloud card slides across in front of it; no fade, no smoke simulation); the fighters peel away; fade to a plate matching frame 1 (loop). |

## Decisions (High Command, judging the open points)
- No threat text or lock tone in the opening: the calm must-have wins; the hook is the moving close-up and the title.
- City: a cheap texture plane for scale; drop it if no good CC0 texture is found.
- Shot 7: a cloud card wipes across the sinking plane (render budget, no ghostly fade).
- One baked smoke-trail asset (a curve with a smoke flipbook) reused in shots 5-7: same side, colour and density.
- Frame 0 is the thumbnail: gear folded, the fictional tail insignia clearly visible.
- Night render order: shot 3 (cloud) and shot 5 (fire) first, so a failure can fall back the same night.
- **No people moving outside the aircraft** (the person, 16 Dec: people are too hard to animate): the crew bail-out is replaced by cargo pallets dropping on parachutes. **Pilots in the cockpits are allowed** (the person, same day): seated, helmet on, dark visor down so no face shows, at most a small head turn; fighter pilots visible in shots 2-4, the C-17's two pilots seen through its windows in shot 1 if it reads.
- Cut: the gloved-hand cockpit insert (big asset cost, too close to the reference); flares (time and realism).
- Two flashes in total, more than 1 s apart. Clouds mostly as plates on image planes. The song is picked first and the cuts follow its beat.

## Render budget
About 7 h for 750 frames (about 33 s a frame on average). Plate shots 15-25 s a frame (64-128 samples, denoised);
shots 3 and 5 about 45-70 s. Over 40 s a frame: halve the samples, then try EEVEE. PNG frames so a crash can resume.
A 5-minute worst-frame test of each shot before the night. Book the whole night on the graphics card.

## Day-0 checklist
F-22 licence checked and its bay doors working in Blender; C-17 ramp hinged, gear folded, markings swapped for
fictional ones; CC0 aerial texture; song and BPM; worst-frame tests. Credit every CC BY model in the caption.
