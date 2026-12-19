# Edit list of the full video

The pictures were rendered for 32 beats at a stand-in of 80 beats per minute: 720 pictures at 30 per
second. The person then chose the song "worry (ultra slowed)" (LONOWN & riserayss), whose kick comes
about every 0.86 s, so the cuts did not sit on its beat. **Versions 3 and 4 are cut to that song** from
the pictures that exist: of most shots only a part is shown (`SHOWN` in `finish/edit.py`), so that the
cuts fall on the song's beats and the dashboard lights up on its drop. No shot has spare pictures, so
the video got shorter: 654 pictures = 21.80 s. All cuts are hard cuts; the last picture runs on into picture 0.

Two dark, slow stretches are shown a little slower than they were rendered (`SLOWED`): the cabin before
the dashboard lights up (23 pictures over 26 places) and the dark hall of the loop (22 over 26). The
pictures in between are mixed from their two neighbours as light, before the look and the grain
(`finish.mixed`). Measured: motion and sharpness stay even through both. This is only good where
little moves: the needle's sweep after the dashboard lights up would show double, so that part is not slowed.

The list that the computer uses is `finish/edit.py` (`ORDER`, `SHOWN`, `SLOWED`); the joining and the
sound both read it, so shots can change places or lengths without rendering anything again. This page
explains it (`join.py --list` prints the table below with the numbers of the moment, and how far each
cut is from a beat).

A picture keeps the number it was rendered with (its place in `blender/shots.py`); the table is in
the order of the video. The person chose it: the hall first, the logo second, the side third.

## Version 5, the approved one (19 December 2026)

The person's screen recording of the editor showed the song starting at its very beginning together
with the video, not 3.22 s in as version 4 assumed: every cut came 0.12 to 0.17 s after a beat. Version 5
is version 4 with the opening 4 pictures shorter (0-130), so everything after it is 0.13 s earlier and
fits the song from its beginning: 650 pictures, 21.67 s. Cuts at 4.37, 5.23, 9.57, 13.00, 14.63, 18.20,
19.90 and 20.80 s, all within 0.04 s of a beat of the recording except 14.63 (0.09 s early, as before).
The dashboard lights up at 13.87 s on an ordinary beat; the song's big drop comes at about 17.3 s, in
the exhaust shot. The tables below are version 4: for version 5 take 0.13 s off every time after the
first shot.

## Shots (version 4)

| Shot | Time in the video (s) | Pictures shown (of those rendered) | Places | Clip folder | Its cut sits |
| --- | --- | --- | --- | --- | --- |
| 1 hall, headlights on | 0.00-4.50 | 0-134 (all) | 135 | `open_v3` | start of the video |
| Badge | 4.50-5.37 | 348-373 (of 338-381) | 26 | `badge_ignition` | on a beat |
| 2 along the side | 5.37-9.70 | 138-267 (of 135-269) | 130 | `s2_full` | on a beat |
| Rear in the rain | 9.70-13.13 | 543-645 (of 540-651) | 103 | `rear_v2` | on a beat |
| Ignition | 13.13-14.77 | 382-427 (all; 382-404 slowed) | 49 | `badge_ignition` | on a beat |
| Exhaust, close up | 14.77-18.33 | 433-539 (of 428-539) | 107 | `exhaust` | 0.11 s before a beat: the ignition has no more pictures, and its needle cannot be slowed |
| 3 parked wheel in the rain | 18.33-20.03 | 287-337 (of 270-337) | 51 | `s3_v2` | on a beat |
| 6 hall, lights on | 20.03-20.93 | 659-685 (of 652-697) | 27 | `out_v2` | on a beat |
| Loop, the dark hall | 20.93-21.80 | 698-719 (all, slowed) | 26 | `loop_v2` | on a beat: this cut is the lights going out; the video ends on a beat |

Moments: the headlights flicker at 1.13 s (0.06 s after a beat) and are on at 1.50 s; **the dashboard
lights up at 14.00 s, on the song's drop**; the brake lights come on at 19.27 s (0.08 s after a beat);
the lights go out at 20.93 s as the cut to the dark hall, on a beat. In Instagram's music picker the
song has to start so that its drop is at 14.00 s of the video (High Command: start offset 3.22 s of its
recording).

Version 3 (the day before) had the cut into the ignition at 13.23 s, the lights going out inside the
shot at 20.93 s and a cut in the dark at 21.33 s, half a beat off.

The exhaust close-up took the place of the front in the rain (same pictures 428-539, same five
beats) and sits right after the ignition, so the engine is running in it. The front shot's pictures
are kept in `front_rain`; `shots.EXHAUST_SHOT = False` brings the shot back.
The exhaust is shown closer than it was rendered (`CLOSER` in `finish/finish.py`: 1.25 to 1.3 times,
a slow push in, sharpened back a little, then the grain on top), so its tip sits lower in the
picture and the black ground below it is gone. That costs no rendering; `previews/exhaust-closer.jpg`.
Rain that fell between the lens and the car showed in that shot as blood-red blurred bars, each for
one picture only (the worst in pictures 499 and 525): flashes. `WIPE` in `finish/finish.py` takes out
what is wide and there for a single picture; the biggest jump in brightness from one picture to the
next went from 0.019 to 0.005. If the shot is rendered again: keep the rain away from the lens.
Older clips that are no longer used: `s1_v2`, `rear_rain`, `s4_6` (flat puddles, dust that stood
still), `s1_full` (old badge and paint), `s3_full` (the car slides).

## Where the sounds land

`sound/make_sound.py` places every sound from the edit list, so they follow a new order by
themselves. The picture can only change on a whole picture, so it may be up to 0.02 s away from
the sound.

| Time (s) | What is heard |
| --- | --- |
| 0.00-4.50 | Rain on the roof, dull, from inside the hall |
| 1.13, 1.50 | Soft click, then click: the headlights flicker and come on |
| 4.50-5.37 | Rain outside, bright (badge); a breath of air as the light glides over it at 4.9 |
| 5.37-9.70 | Hall again (side) |
| 9.70-13.13 | Rain outside, bright and close (rear) |
| 13.13-14.77 | Inside the car: the rain is dull again |
| **14.00** | Loudest click: **the instruments light up**; the needle's hum; starter from 14.06 |
| 14.37 | The engine starts, revs up, then settles down to idling |
| 14.77-18.33 | Exhaust close-up: the idling engine at its loudest |
| 18.33-20.03 | Wheel in the rain: idling, a little further away; soft click of the brake lights at 19.27 |
| 20.03 | Hall: engine idling, rain on the roof again |
| 20.93 | Click: all lights out (the cut to the dark hall), the engine stops |
| 21.2-21.6 | Three small ticks of cooling metal, then back to the start |

## The join: one command

When all clips are rendered (`--check` says what is still missing):

    <blender folder>/5.2/python/bin/python.exe car-cinematic/finish/join.py --out <render folder>

It checks every picture, gives the new ones the finishing look, calculates the sound, joins all of
it in Blender's window (which closes by itself) and checks the result: 720 pictures, 1080x1920,
24 s, with sound. The video is `<render folder>/car_cinematic_full.mp4` (`--name` gives it another name).

It renders nothing, but it opens Blender and works the processor hard for some minutes.

Done on 17 December 2026 with all 720 pictures of the first order (about 8 minutes): every cut fell
on its picture, the only sudden light changes were the planned ones, and the last picture ran on
into picture 0.
Done again on 18 December 2026 with the new order, still 24 s (`--name car_cinematic_v2.mp4`, so the first
video stays): the same checks passed.

**Version 3 (19 December 2026, cut to the song)** was not joined by Blender, because another project
was rendering on the graphics card: the finished pictures of `<render folder>/film` were put together in
the edit list's order by Windows' own video tools (one picture = one clip of exactly 333333 ticks; with
clips of 333333 and 333334 ticks in turn the file got an extra picture of no length every third
picture), with the sound from `sound/make_sound.py`. The file is `car_cinematic_v3.mp4`: 654 pictures,
21.80 s, 9.5 Mbit/s. Checked: 23 places at the cuts and moments show the right picture.
`join.py` gives the same video once the card is free.

**Version 4 (the same day)** was made the same way: `join.py --pictures` checks the pictures, makes the
mixed ones and the sound and writes the order of the pictures to `<render folder>/film_order.txt`, without
opening Blender. `car_cinematic_v4.mp4`: 654 pictures, 21.80 s; 25 places checked.

## If the song has another tempo

`BPM` is set in `blender/shots.py`, `finish/finish.py` and `finish/edit.py`
(`join.py` stops if they differ). Another tempo gives every shot another length, so the clips
would have to be rendered again: pick the song first if the cuts must be exactly on its beat.
