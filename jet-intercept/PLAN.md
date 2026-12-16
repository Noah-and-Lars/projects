# INTERCEPT (jet vs cargo plane): plan after the debate

Status: plan only, on hold until the car video is finished and the models are in the PC models folder.
Debate on 16 Dec 2026: an advocate chat attacked, a defender chat answered (2 rounds); High Command judged.
Style reference: a game trailer the person showed (style only, copy no shots). See `IDEAS.md`.

## Shot list (~21 s, 9 cuts, about 630 frames, 30 fps, 1080x1920; after 4 debate rounds)
One master scene in metres (C-17 at 230 m/s, fighters at 260 m/s); every shot is a camera in it. The C-17
always flies screen left to right; the fighters come from behind-left; no camera crosses the line.

| # | Time | Shot |
| --- | --- | --- |
| 1 | 0-2.0 s | The cloud plate drifting from frame 1 (matches the last frame) (matches the last frame), the C-17's tail entering by frame 3 and fuselage slide in, fictional grey-blue insignia clear, a tiny fighter far behind-left. Title by 0.5 s. Calm. The thumbnail. |
| 2 | 2.0-4.0 s | Far camera: two rust-red fighters pass the lens (at least a third of the frame) toward the C-17. Must-have. |
| 3 | 4.0-6.0 s | Chase camera rolling through one cloud (the only volume); nothing below but cloud. |
| 3b | 6.0-7.5 s | Side close-up of the cockpit: the helmeted pilot (dark visor, no face) turns their head toward the C-17. |
| 4 | 7.5-9.5 s | Under the wing: the bay opens (fallback: wing rail), the missile drops, ignition (flash 1). |
| 4b | 9.5-10.5 s | A whip along the missile's trail, motion blur on. |
| 5 | 10.5-13.0 s | The C-17 fills at least half the frame, the trail enters from the left: the missile hits an outer wing engine and **the engine explodes**: a fireball (flash 2, 4-frame hold), burning debris and engine parts flying back, the engine torn half off its pylon, fire streaming off the wing, black smoke against bright cloud. |
| 6 | 13.0-17.0 s | The burning C-17 rolls onto its wing and drops nose-first into the cloud deck, trailing fire and black smoke, until the clouds swallow it. |
| 7 | 17.0-21.0 s | The camera follows the lead fighter alongside as its weapons-bay doors close (the model's own animation); the black smoke trail sinks into the clouds behind; it banks away; fade to the cloud plate from frame 1 (loop). |

## Decisions (High Command, judging the open points)
- Pacing: shots 1 and 7 stay long (calm-to-chaos contrast); the middle runs in hard-edit cuts.
- No threat text or lock tone in the opening: the calm must-have wins; the hook is the moving close-up and the title.
- **Everything happens above the clouds** (the person, 16 Dec): no city, no ground, no crash impact. The burning C-17 falls into the clouds; the camera stays with the fighter as its bay doors close.
- Shot 7: a cloud card wipes across the sinking plane (render budget, no ghostly fade).
- One baked smoke-trail asset (a curve with a smoke flipbook) reused in shots 5-7: same side, colour and density.
- Frame 0 is the thumbnail: gear folded, the fictional tail insignia clearly visible.
- Night render order: shot 3 (cloud) and shot 5 (fire) first, so a failure can fall back the same night.
- **The story is simply: the cargo plane is shot down and crashes** (the person, 16 Dec, correcting the debate's drift). No crates, no parachutes, no end card. No people moving outside the aircraft; the fighter pilot bust (shot 3b) is the only person.
- Cut: the gloved-hand cockpit insert (big asset cost, too close to the reference); flares (time and realism).
- Two flashes in total (ignition, hit), more than 1 s apart. Clouds mostly as plates on image planes. The song is picked first and the cuts follow its beat.

## Render budget
Target about 25 s a frame: 630 frames in about 4.4 h, over 2 h of margin (shot 3 at 75% resolution if needed). Plate shots 15-25 s a frame (64-128 samples, denoised);
shots 3 and 5 about 45-70 s. Over 40 s a frame: halve the samples, then try EEVEE. PNG frames so a crash can resume.
A 5-minute worst-frame test of each shot before the night. Book the whole night on the graphics card.

## Day-0 checklist
F-22 licence checked and its bay doors working in Blender; C-17 ramp hinged, gear folded, markings swapped for
fictional ones; song and BPM; worst-frame tests. Credit every CC BY model in the caption.

Build brief checks: scene units in metres, camera clip start, the denoiser on fast shots, motion blur on, the HDRI sun
matching the cloud plates. F-22: glTF import, the bay-door action, the missile as a separate object. C-17: ramp
separate with its pivot on the hinge, gear separate, markings swappable. A CC0 pilot or helmet bust.
