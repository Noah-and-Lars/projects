# Edit list of the full video

32 beats at the stand-in of 80 beats per minute = 720 pictures at 30 per second = 24.00 s.
One beat is 0.75 s, or 22.5 pictures. All cuts are hard cuts; the last picture runs on into picture 0.

The list that the computer uses stands at the top of `finish/join.py`; this page explains it
(`join.py --list` prints the table below with the numbers of the moment).

## Shots

| Shot | Beats | Pictures (first-last) | Count | Time (s) | Clip folder |
| --- | --- | --- | --- | --- | --- |
| 1 hall, headlights on | 0-6 | 0-134 | 135 | 0.00-4.50 | `s1_v2` |
| 2 along the side | 6-12 | 135-269 | 135 | 4.50-9.00 | `s2_full` |
| 3 parked wheel in the rain | 12-15 | 270-337 | 68 | 9.00-11.27 | `s3_v2` |
| Badge | 15-17 | 338-381 | 44 | 11.27-12.73 | `badge_ignition` |
| Ignition | 17-19 | 382-427 | 46 | 12.73-14.27 | `badge_ignition` |
| Front in the rain | 19-24 | 428-539 | 112 | 14.27-18.00 | `front_rain` |
| Rear in the rain | 24-29 | 540-651 | 112 | 18.00-21.73 | `rear_rain` |
| 6 hall, lights out | 29-31 | 652-697 | 46 | 21.73-23.27 | `s4_6` |
| Loop, shot 1's camera | 31-32 | 698-719 | 22 | 23.27-24.00 | `s4_6` |

Left out: the driving shots (pictures 428-651 in `s4_6`). The car stays parked in the whole video.
Do not use either: `s1_full` (old badge and paint, jumps at the loop) and `s3_full` (the car slides).

## Where the sounds land

The picture can only change on a whole picture, so it may be up to 0.02 s away from the sound.

| Beat | Time (s) | Picture | What is heard |
| --- | --- | --- | --- |
| 0-12 | 0.00-9.00 | 0-269 | Rain on the roof, dull, from inside the hall |
| 1.5 | 1.13 | 34 | Soft click: the headlights flicker |
| 2 | 1.50 | 45 | Click: the headlights are on |
| 12-17 | 9.00-12.75 | 270-381 | Rain outside, bright and close (wheel and badge) |
| 14 | 10.50 | 315 | Soft click: brake lights |
| 16 | 12.00 | 360 | A breath of air as the light glides over the badge |
| 17-19 | 12.75-14.25 | 382-427 | Inside the car: the rain is dull again |
| 18 | 13.50 | 405 | Loudest click: the instruments light up; the needle's hum |
| 18.1-18.5 | 13.56-13.88 | 407-416 | Starter |
| **18.5** | **13.88** | **416** | **The engine starts**, revs up until beat 18.7 |
| 19 | 14.25 | 428 | Cut to the yard: rain outside, the engine settles down to idling by beat 20.4 |
| 24 | 18.00 | 540 | Cut to the rear: the idling engine is louder, close to the exhausts |
| 29 | 21.75 | 652 | Hall: engine idling, rain on the roof again |
| 30.5 | 22.88 | 686 | Click: all lights out, the engine stops |
| 31-31.7 | 23.21-23.79 | 696-714 | Three small ticks of cooling metal, then back to the start |

## The join: one command

When all clips are rendered (`--check` says what is still missing):

    <blender folder>/5.2/python/bin/python.exe car-cinematic/finish/join.py --out <render folder>

It checks every picture, gives the new ones the finishing look, calculates the sound, joins all of
it in Blender's window (which closes by itself) and checks the result: 720 pictures, 1080x1920,
24 s, with sound. The video is `<render folder>/car_cinematic_full.mp4`.

It renders nothing, but it opens Blender and works the processor hard for some minutes.

Done on 17 December 2026 with all 720 pictures (about 8 minutes): every cut falls on its picture, the
only sudden light changes are the planned ones, and the last picture runs on into picture 0.

## If the song has another tempo

`BPM` is set in `blender/shots.py`, `finish/finish.py`, `finish/join.py` and `sound/make_sound.py`
(`join.py` stops if they differ). Another tempo gives every shot another length, so the clips
would have to be rendered again: pick the song first if the cuts must be exactly on its beat.
