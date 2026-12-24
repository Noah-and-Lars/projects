# Car game (realistic racing, Forza-style): plan

Approved by the person 22 Dec 2026. **Private project**: not for Instagram or YouTube, only for the person and a
friend. The social-video rules (hooks, captions, length) do not apply. Aim: as realistic as possible, built one piece
at a time. Each piece is approved by the person before the next one starts.

## Tools
- **Blender** makes the parts. **Unreal Engine 5** runs the game (later, on the person's PC).
- **Piece 1 moved to a local chat on the PC** (the person's choice, 23 Dec 2026). Start from `HANDOVER.md`.
- Cloud machine checked 22 Dec: 4 CPU cores, 15 GB RAM, no graphics card, Python 3.13; `bpy` 5.3.1 is listed on PyPI
  with a matching Linux build. Installed and tested: a 1280x720 studio
  picture of a simple stand-in shape took 36 s (32 samples, denoised) or 57 s (64 samples). The real car will be slower.
- Studio scene: `blender/studio.py`. Its reflections use Poly Haven "Studio Small 08" (CC0), downloaded each time.

## Models: free ones for the hard parts
| Piece | Source | Status |
| --- | --- | --- |
| Car | BMW M4 CSL by mpgs.studio, CC BY 4.0 (link and credit in `MODEL-LIBRARY.md`) | Licence and download rechecked 22 Dec. ~988k triangles. Badges may stay (private); remove them if the game is ever released |
| Skies, surfaces, rocks, plants | Poly Haven (CC0) | OK |
| Garage | "F1 Pit Garage - Free Scene" by xabokhlo, Sketchfab `4fc3fcbab7bc45f688c69914e2ff2fdf`, CC BY | Origin NOT checked yet |
| Barriers, lights, tyre walls | "Race Track Assets Pack" by alex20010804, Sketchfab `4a863e7005d647adb2f72775cf41e808`, CC BY | Origin NOT checked yet (has the tag "gran": rule out a game rip) |
| Track road | Made by us in Blender | Later |

CC0 or CC BY only, no game rips (also be wary of real-circuit uploads). Keep a credits list for the game folder.

## Pieces
| # | Piece | Where | Done when |
| --- | --- | --- | --- |
| 1 | **BMW in Blender (done, approved by the person 24 Dec 2026)** | PC | The person approves 3 pictures |
| 2 | **Close-up quality: wheels, brakes, lights, interior (done, approved by the person 24 Dec 2026)** | PC | Close-ups hold up |
| 3 | **Car in Unreal (done, approved by the person 24 Dec 2026)** | PC | Looks nearly as good live |
| 4 | **Driving: weight, grip, gears, drifting (first version built 24 Dec 2026, the person is trying it)** | PC | Fun to drive |
| 5 | Short piece of track, then one circuit | Blender, then PC | A full lap at sunset |
| 6 | Sound, cameras, lap timer, computer drivers | PC | Feels like a real game |

## Piece 1 in detail
1. Before the car file arrives: install Blender, build a photo-studio scene (floor, soft lights, Poly Haven sky), and
   time one test picture of a simple stand-in shape. Report the time per picture.
2. The person downloads the BMW from Sketchfab (login needed) and uploads it to the build chat. If it is too big to
   upload, this step waits until they are home.
3. Check the model: gaps, bad surfaces, missing parts, real-world size.
4. Separate the wheels, steering wheel and doors, each with its turning point in the right place.
5. Redo the paint, glass, tyres and lights.
6. Send 3 pictures: front, side, close-up. Then stop and wait for the person.

## Saving
The repo is public: never commit the car model, any .blend or texture containing it, or personal details. Commit only
scripts and notes. Keep the finished .blend on the PC, outside the repo folder, and tell the person where it is.

## Still to ask when the person is home
- Nothing open. Disk space checked 24 Dec: about 870 GB free, and Unreal 5.8 is already installed.

## Feature requests (for piece 4, driving)
- **Clutch on Shift (the person, 23 Dec 2026):** holding Shift = clutch pedal down. The engine is disconnected from the
  wheels, so the throttle revs it freely (rev counter, engine sound and exhaust pops follow, the car doesn't move).
  Releasing Shift with high revs = a clutch kick: a sharp jolt, wheelspin and tyre smoke (launches, drift starts).
  Also used for manual gear changes. Unreal's Chaos Vehicle supports this (clutch strength / manual gearbox); key
  mappable later.
- **Hands on the steering wheel (the person, 24 Dec 2026):** they will find hand models for the driver's view. Wanted: rigged,
  CC0 or CC BY. Check licence and origin, add the credit, then make them hold and turn the wheel.
