# INTERCEPT: build

The plan and shot list are in `PLAN.md`; the model check is in `MODELS.md`. Model files, renders and
the built .blend stay outside the repo.

## Run it (Blender 5.2)
```
# build only (processor, about 12 s): prints sizes, insignia spots, pilot position, BUILD OK
blender -b -P jet-intercept/blender/scene.py -- --models MODELS
# test stills (refuses while the graphics card is busy or another Blender is open)
blender -b -P jet-intercept/blender/scene.py -- --models MODELS --views all --stills OUT --res 0.5 --samples 64
```
Frames of the edit through the shot camera: `--pick 40,90,345 --stills OUT`. `--noanim` builds the planes only.
`MODELS` holds `C-17B/scene.gltf` and `F-22/scene.gltf` (or set `JET_MODELS`). `--save FILE.blend`
keeps the built scene to look at in the Blender window. Test views: `c17_side`, `c17_above`,
`c17_tail`, `f22_side`, `f22_above`, `f22_bay` (bay open), `f22_closing` (doors closing), `cockpit`.

## Files
| File | What it does |
| --- | --- |
| `blender/scene.py` | Entry point: master scene in metres (30 fps, 1080x1920, 630 frames, everything above the clouds), sky and sun, the three aircraft in their frame-1 layout, test cameras, the graphics-card check. |
| `blender/planes.py` | Imports the C-17 (gear hidden, markings swapped, the outer right engine cut out as `C17_Engine4` with its hinge at the pylon, for the shot 5 explosion) and the F-22s (imported at the file's 24 fps so its frame numbers stay true, scaled x6.85 to 18.9 m, gear up, the stray ground-equipment part hidden, `key_bay(jet, frame, n, "open")` / `"close"` play the model's own bay-door movement on our timeline, the right missile as its own object `Viper1_Missile`, rust-red insignia). |
| `blender/marks.py` | Paints the C-17's US markings out of its textures (in memory) and paints fictional grey-blue insignia and a plain grey-blue fin band in; makes the fighters' rust-red insignia and projects them onto the F-22 skin. |
| `blender/timeline.py` | Story times, the 4-frame hold at the hit, flight paths (C-17 rolls and dives into the deck, fighters bank away), the missile's path, the shot cameras. |
| `blender/animate.py` | Keys all of it on every frame: plane rigs, missile, the torn engine, bay open/close, pilot head, `ShotCam` (with a motion-blur key just past each cut). |
| `blender/fx.py` | Fire and smoke as camera-facing puffs rebuilt each frame (missile flame and trail, fireball, engine fire and black smoke, burning debris), the flash lights, the shot-3 cloud volume. |
| `blender/clouds.py` | The procedural cloud deck, the shot-6 slab volume, and the far cumulus plates (CC0 photos from `<models>/clouds/`, blue sky keyed out in code, turned to the shot camera). See `CLOUDS.md`. |
| `blender/title.py` | The title INTERCEPT in shot 1, locked to the shot camera, on screen by 0.5 s, clear of the right 12 % and bottom 18 %. |
| `SOUND.md`, `CAPTION.md` | Sound-effects plan per shot with sync frames; caption and pinned-comment draft. |
| `sound/make_sound.py` | The sound-effects mix, calculated from noise and tones (wind, drone, doppler fly-by, bay doors, launch, explosion, fire, the fall); -21 LUFS, loops. |
| `blender/join.py` | Joins the frames and the sound mix into the finished MP4 (no card needed). |
| `RENDER.md` | The full render plan: order, time estimates, the exact commands. |
| `blender/pilot.py` | Seated pilot: the "Fighter Pilot Character" model by SoftNote (CC BY 4.0) from `<models>/fighter_pilot_character/` (scaled, turned, lower body cut, textures shrunk to 1K once), or, without it, one built from simple shapes. The head turns on `<name>_PilotHead`. |

World axes: +X is the flight direction, +Z up; a camera on the -Y side sees the planes go left to right.
Speeds: C-17 230 m/s, fighters 260 m/s (`scene.py`).

## Markings (all fictional)
- C-17: gone are the US roundels (both wings and fuselage sides), "USAF", "U.S. AIR FORCE", unit
  lettering and badges, serials, the tail's city band, the flag, the rudder stripe and a unit emblem.
  In their place: a grey-blue ring with a pale diamond (wings, fuselage, fin) and a plain grey-blue fin band.
- F-22: its textures had no markings. Added: a rust-red ring with a down-pointing triangle on both
  fuselage sides behind the cockpit and on both outer wings.

## Credits (CC BY 4.0, both in the caption)
- Cargo plane model: "Boeing C-17B Globemaster III" by MirzaArrafiERV_45 (CC BY 4.0)
- Fighter model: "F22 Raptor FREE" by NLM (CC BY 4.0)

## Status (16 Dec 2026)
Day-0 build done and builds without errors on the processor. Not rendered yet (the car has the
card): the first test stills (`--views all`) wait for a card gap. Next: the shots.
