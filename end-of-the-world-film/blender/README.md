# Building the film from scripts

Each shot is one Python script that builds the whole scene from nothing and renders it. The scripts are the real
source: no .blend files are kept here (one saved in a newer Blender may not open in an older one).

| File | What it is |
| --- | --- |
| `common.py` | Shared helpers: settings, materials, cloud noise |
| `shot1_missile.py` | Shot 1, on the missile (13 s, 312 frames) |
| `planets.py` | Earth and the two made-up worlds, used by shots 2-7; also renders one close still of each |
| `space.py` | Shots 2, 3, 6 and 7: trails and explosions, black hole, all three worlds, lights out (4 and 5 not built yet) |

## Rendering on the PC
Written for Blender 5.0 or newer; tested only on 5.3.1 in the cloud so far, **not yet on the PC's 5.2**. Ask High Command
before using the graphics card.

    blender -b -P shot1_missile.py -- --still 1.2,3.3,11 --device OPTIX --res 1920x1080 --samples 128 --bounces 4 --out <folder outside the repo>
    blender -b -P shot1_missile.py -- --anim --device OPTIX --res 1920x1080 --samples 128 --bounces 4 --out <folder outside the repo>

- Do the three stills first, and note the seconds per picture and the graphics memory used.
- `--fine 0.8` makes smaller cloud blocks (more detail, more memory). `--fine 1.25` is lighter.
- A stopped `--anim` render carries on where it was. `--frames 100-200` renders a part.
- `--no-clouds` and `--raw` (no glow) are for quick checks of the metal.

## Shot 1 notes
- Camera, speed, climb, headings and leaving times come from the camera planner page. "Lens 72" there means a
  72-degree wide view.
- Changed from the planner: the other missiles are nearer and drawn 2.2 times life size so they show, and the left one
  sits higher and flies south-east, so our own nose doesn't hide it or its trail.
- Clouds are real volumes: two block grids written when the script runs, fine near the flight path and coarse far away.
- No downloads: everything is made in the script, so there is nothing to credit.

## Planets
    blender -b -P planets.py -- --still earth,world2,world3 --device OPTIX --res 1920x1080 --samples 256 --size 8192 --maps <folder outside the repo> --out <folder outside the repo>

- The first run downloads five NASA maps (about 11 MB) and works out the two made-up worlds. That takes minutes at
  `--size 4096`, much longer and with a lot more memory at 8192; after that the maps are reused.
- Earth: NASA land colours, height map, 2016 city lights (Black Marble), and real clouds from 25 March 2024. Two satellites
  are combined so the sun-glare stripes cancel out. Credit line in `MODEL-LIBRARY.md`.
- Worlds 2 and 3 are made from numbers only: no downloads.

## Shots 2, 3, 6 and 7
    blender -b -P space.py -- --shot 2,3,6,7 --device OPTIX --res 1920x1080 --samples 256 --size 8192 --hole 8192 --maps <folder outside the repo> --out <folder outside the repo>

- `--shot 3 --at 4.5` makes a still of another moment; `--shot 3 --anim` renders the whole shot (stopped renders carry on).
- **Black hole:** the bent light is worked out ray by ray (Schwarzschild) once, saved as maps, and shown on a flat card that
  always faces the camera. So it renders fast, and its disc turns.
- **Trails and explosions** are placed from a list of arcs: 26 from the camera planner for Earth, random town-to-town
  paths for the other worlds. No smoke simulation. Shot 3 carries on shot 2's war so the scars match.
- **Lights out:** each ground material has a node called `Life`; going from 1 to 0 kills the city lights in patches.
