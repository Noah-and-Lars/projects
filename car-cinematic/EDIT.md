# Edit list of the full video

32 beats at the stand-in of 80 beats per minute = 720 pictures at 30 per second = 24.00 s.
One beat is 0.75 s, or 22.5 pictures. All cuts are hard cuts; the last picture runs on into picture 0.

The list that the computer uses is `finish/edit.py` (`ORDER`); the joining and the sound both read it,
so shots can change places without rendering anything again. This page explains it
(`join.py --list` prints the table below with the numbers of the moment).

A picture keeps the number it was rendered with (its place in `blender/shots.py`); the table is in
the order of the video. The person chose it: the hall first, the logo second, the side third.

## Shots

| Shot | Time in the video (s) | Pictures as rendered | Count | Clip folder |
| --- | --- | --- | --- | --- |
| 1 hall, headlights on | 0.00-4.50 | 0-134 | 135 | `open_v3` |
| Badge | 4.50-5.97 | 338-381 | 44 | `badge_ignition` |
| 2 along the side | 5.97-10.47 | 135-269 | 135 | `s2_full` |
| Rear in the rain | 10.47-14.20 | 540-651 | 112 | `rear_v2` |
| Ignition | 14.20-15.73 | 382-427 | 46 | `badge_ignition` |
| Exhaust, close up | 15.73-19.47 | 428-539 | 112 | `exhaust` |
| 3 parked wheel in the rain | 19.47-21.73 | 270-337 | 68 | `s3_v2` |
| 6 hall, lights out | 21.73-23.27 | 652-697 | 46 | `out_v2` |
| Loop, shot 1's camera | 23.27-24.00 | 698-719 | 22 | `loop_v2` |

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
| 0.00-10.47 | Rain on the roof, dull, from inside the hall (hall, badge in the yard: bright rain, side) |
| 1.13, 1.50 | Soft click, then click: the headlights flicker and come on |
| 5.25 | A breath of air as the light glides over the badge |
| 10.47-14.20 | Rain outside, bright and close (rear) |
| 14.20-15.73 | Inside the car: the rain is dull again |
| 14.95 | Loudest click: the instruments light up; the needle's hum |
| 15.03-15.33 | Starter |
| **15.33** | **The engine starts**, revs up, then settles down to idling |
| 15.73-19.47 | Exhaust close-up: the idling engine at its loudest |
| 19.47-21.73 | Wheel in the rain: idling, a little further away; soft click of the brake lights at 20.97 |
| 21.73 | Hall: engine idling, rain on the roof again |
| 22.88 | Click: all lights out, the engine stops |
| 23.21-23.79 | Three small ticks of cooling metal, then back to the start |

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
Done again on 18 December 2026 with the order above (`--name car_cinematic_v2.mp4`, so the first
video stays): the same checks passed.

## If the song has another tempo

`BPM` is set in `blender/shots.py`, `finish/finish.py` and `finish/edit.py`
(`join.py` stops if they differ). Another tempo gives every shot another length, so the clips
would have to be rendered again: pick the song first if the cuts must be exactly on its beat.
