# Havoc Bay: Land Battle — phased plan

One phase at a time. Each phase ends with a short playtest checklist for the owner, and the next
phase starts only after the owner's feedback. After each phase: no console errors on Low, Medium
and High, then a commit.

| # | Phase | Status |
|---|---|---|
| 1 | Mode setup, test terrain, on-foot player and rifle | Done (owner playtested 2026-11-30) |
| 2a | Map layout: the ground (terrain, river, roads, bridges, runways, points, spawns) | Built (owner: ground looked too flat; fixed in 2b) |
| 2b | Map layout: villages, ruined town, base buildings, trees, hedges, ground look | Built (owner: too slow, a bit empty; fixed in 2c) |
| 2c | Speed fix and a war-torn battlefield (craters, wrecks, trenches, smoke) | Built (owner: steady fps on Medium; wants more going on) |
| 2d | Artillery barrages, horizon guns, many more smoke columns and fires | Built |
| 2e | Fords, farms, woods, walls, bunkers, landmarks, industrial yard, worn roads, roadside wrecks, edge warning, ambience, AA fire | Built; then switched off (owner, 2026-11-30): files kept behind `BATTLEGROUND_ENABLED` |
| D1 | Desert map: the ground (coast, bays, wadis, ridges, town hill, roads, bases, points, spawns) | Built, waiting for playtest |
| D2 | Desert map with the owner's models: old town, villages, ports, refineries, base defences, plants | Built (owner said "just make the map" before playtesting D1), waiting for playtest |
| D3 | Desert map: war damage, smoke and artillery, rocks | – |
| 3 | Humvee | – |
| 4 | Tank, RPG-7 and repair tool | – |
| 5 | Jet flight only (test area) | – |
| 6 | Jet weapons and damage | – |
| 7 | Objectives and the Red vs Blue loop | – |
| 8 | Bots | – |
| 9 | Battle effects and polish (war damage moved to 2c, artillery and smoke to 2d) | – |
| 10 | Online | – |
| 11 | Touch controls | – |
| 12 | Release | – |

## 1. Mode setup, test terrain, on-foot player and rifle

- Its own page at `havoc-bay/land/` with a start screen, pause menu, settings (graphics, mouse
  sensitivity, invert Y, field of view, volume) and an F3 performance overlay.
- A 1.6 x 1.6 km test area: spawn pad, a hill with a 910 m winding road (grade about 1 in 10), slope
  ramps at 25, 35, 45 and 55 degrees (the first two walkable), step blocks of 0.2 to 0.5 m (up to
  0.4 m is stepped up without jumping), a two-storey building with a doorway, stairs, windows and a
  roof, low walls (0.4 to 1.6 m) and crates, and a shooting range with targets at 25 to 400 m.
- On-foot soldier: run, sprint with stamina, crouch and prone, jump, slopes, steps, weight.
- Rifle: real bullets with drop (zeroed at 100 m), aiming down sights, recoil and sway, reloads,
  targets that fall and reset, hit markers.

## 2. Full map layout (split in two playtests)

### 2a. The ground

- 20 x 20 km world, point-symmetric (Red's half is Blue's turned 180 degrees). Ground units stay in
  a 4.6 x 5.8 km box round the battle zone; the rest is farmland and far mountains for jets.
- Terrain baked from one height function into a 6 km fine heightmap (5 m cells, matched by a
  Rapier heightfield) and a 20 km coarse one (40 m), drawn by a quadtree of chunks.
- River across the middle with three 12 m concrete bridges (Bramley, Millbridge, Dunmore) and
  swimming. Blue base south, Red base north, 4.5 km apart, each with a 1.9 km runway, apron,
  taxiway and a depot with painted vehicle bays. Five capture points (A Ashford, B Bramley,
  C Millbridge, D Dunmore, E Elmsworth) with flags and marker posts.
- 15.9 km of roads (11 roads), grade at most 1 in 10.
- Automatic checks (`js/world/battleground/checks.js`), run on every load and shown on the map:
  road grade (12.5% limit), sideways tilt (8%, 12% at junctions), a 4.6 x 3.2 m clear gap along
  every road, bridge width and end steps, 41 spawn spots (flat, dry, unobstructed), road travel
  times from each base to each point. All pass.
- Map screen (M, click to teleport) and fly camera (V) as test-build tools.
- Travel by road from a base gate: nearest point 0.82 km (humvee 33 s), centre town 2.25 km
  (humvee 90 s, tank 3 min), the same for both teams.

### 2b. What stands on it, and a less flat-looking ground

- Ground look (the owner found 2a "very 2D"): a tiling grass-and-soil detail texture with a normal
  map, hollows shaded darker, a lower sun with less flat sky light, earth banks under hedgerows,
  a third ridge on each side and more medium-scale relief, grass tufts round the player (Medium
  and High).
- Farmland (`fields.js`): rotated field grids per 900 m region, crops, woods (about 1 field in 29),
  hedgerows on 60% of field edges with gateway gaps.
- About 20,000 trees (woods, hedgerow trees, poplar-lined roads, riverside trees, lone trees) and
  23,000 hedge pieces, instanced per 600 m cell with solid trunks and hedges.
- Villages (`settlements.js`): Ashford 16 buildings, Bramley 15 (Elmsworth and Dunmore are them
  turned round): cottages, two-storey houses with stairs, barns, garden walls with gates. Every
  building is checked against roads, water, spawns, flags and slope before it's placed.
- Millbridge: 98 ruined town houses in rows along the streets on both banks, and a church with a
  tower on each bank. The bridge ends and squares are kept open.
- Bases: HQ, barracks, three hangars, a control tower, fuel tanks, and a perimeter blast wall with
  gaps wherever a road passes (14 per base).
- Checks still all pass (roads clear, 42 spawn spots clear). Worst case of four spots, draw calls
  / triangles: Low 86 / 589k, Medium 130 / 892k, High 187 / 1.23M (budget 300 / 1.5M).
- The owner walks it and flies over it with a debug camera.

### 2c. Speed fix and a war-torn battlefield

- Owner's playtest of 2b: under 30 fps on Medium (RTX 3060 Ti, Ryzen 5 5500), and a bit empty;
  owner wants the map war-torn.
- The slowness was physics, not graphics: 52,000 separate static box colliders made each Rapier
  step take 31 ms. They are now merged into 666 triangle-mesh colliders (`Physics.batchBox` /
  `flushBatches`): 0.25 ms. A whole frame is about 1.5 ms of CPU.
- War damage, strongest along the river and round the contested points, none at the bases
  (`war.js` `damageAt`), point-symmetric: 3,400 shell and bomb craters baked into the terrain,
  scorched and burnt ground, dried grass, shattered trees and stumps, more gaps in the hedges,
  damaged villages near the front.
- `warProps.js`: 120 burnt-out wrecks (trucks, APCs, tanks, built from simple shapes) on road
  verges and in fields, tank traps at the bridge approaches, zig-zag trench berms with sandbags
  along both banks and round Bramley and Dunmore, barbed wire, foxholes. All keep clear of roads,
  water, spawns, flags and buildings.
- 26 smoke columns from wrecks and ruins (`../smoke.js`), and smoky war-time haze and sky.
- Checks all pass. Worst case draw calls / triangles: Low 100 / 591k, Medium 167 / 892k,
  High 224 / 1.23M.

### 2d. Artillery and smoke everywhere

- Owner: steady fps on Medium, but still looks empty; wants lots of explosions from random
  artillery and smoke from different spots.
- `artillery.js`: salvos of 3-7 shells every 1.5-5 s, mostly along the front, sometimes 150-650 m
  from the player (never within 70 m: no health yet, so it's scenery), about 1.5 impacts a
  second; shells in the river throw up spray. Guns flash on the horizon beyond the map.
- `../particles.js`: pooled billboard layers (smoke and dust; additive flashes and flames, one
  draw call each) and instanced dirt clods. Each impact: flash, fireball, earth fountain, dust
  ring, lingering smoke, clods.
- Sound reaches you at 343 m/s, muffled with distance, with a rolling rumble; close shells
  whistle in first and shake the camera when the blast arrives.
- 78 smoke columns (wrecks, ruins, burning fields, big fires on the horizon), 68 with flames,
  near-black at the base and rising tall. Effects cost about 0.3 ms of CPU a frame.

### 2e. More to fight over, and a lived-in countryside

- Owner asked for everything suggested plus worn, cracked roads and destroyed cars by the roads.
- Fords: four shallow crossings (0.75 m), with bowl-shaped approaches and banks that meet the
  ground; a dirt track crosses one on each side (tracks may be 1 in 7.7, checked at 15%).
- Cover: farmsteads with walled yards, dry-stone walls on a fifth of the field edges, two big woods
  a side. Bunkers at the bridges and on the ridges. Ammo crates at every capture point.
- Landmarks: windmill, water tower, radio mast, manor house (each side). Industrial yard with a
  factory, warehouses, chimney and a railway siding with wagons. A full railway line was left
  out: it would cross most roads at level crossings (heights, drivability); ask if wanted later.
- Roads: canvas-drawn worn asphalt (cracks, crazing, patches, faded line, crumbling
  edges) with a normal map, mud near the front. Verges: civilian car and van wrecks (some
  overturned), carts, drums, rubble, telegraph poles with wires (some snapped), village signs.
  Haystacks in the fields.
- Battlefield edge: a 10 s "Return to the battlefield" countdown, then back to base (the walls are
  now a backstop 300 m further out).
- Ambient sound (wind gusts, distant small-arms and machine-gun fire, crows) and anti-aircraft
  tracer streams with flak bursts over the battlefield.
- All checks pass; worst case Low 90 / 564k, Medium 150 / 906k, High 194 / 1.17M; about 2 ms
  of CPU a frame.

## D. The desert map (replaces the farmland battleground, owner's choice 2026-11-30)

The owner switched the farmland battleground off (kept in `js/world/battleground/`, back on with
`BATTLEGROUND_ENABLED` in `main.js`) and chose a coastal desert: it suits the humvee, tank,
F/A-18 and A-10, ties in with Havoc Bay's sea modes, needs far fewer trees and hedges (faster),
and its flat-roofed buildings, walls and containers are quick to build well.

### D1. The ground (`js/world/desert/`)

- 20 x 20 km world. The ground fight is on an isthmus about 3.5 km wide with the sea on both
  sides (`eastCoast(z)`; the west coast is it turned round), opening into open desert to the
  north and south: dune fields, flat-topped mesas, mountains on the horizon, for the jets.
- Point-symmetric like the battleground. Bases 2.66 km apart (Blue south, Red north), each with a
  1.15 km east-west runway behind it, apron, two taxiways and a vehicle depot.
- Five points: A Palm Wells and E Date Grove (oasis villages near each base), B West Harbour and
  D East Harbour (ports in the two bays, quays levelled out into the water), C Old Town (on a
  16 m flat-topped hill in the middle).
- Three ridges a side (the ridge outpost over the old town, a rocky rise, a low spur), two wadis
  (dry beds 3.6 m deep that run to the sea; roads dip through them), beaches and low cliffs.
- 11.3 km of roads, all within 10% grade. Shared map checks (`js/world/mapChecks.js`) all pass;
  road contact from a base gate: nearest point 0.73 km (humvee 29 s), old town 1.62 km (65 s).
- Sand ground with wind ripples (`groundDetail` style 'sand'), gravel plains, scrub, packed earth
  at bases and points, pale wadi floors, beach and wet sand. Hazy desert light.
- Worst case seen: Low 51 / 269k, High 95 / 486k draw calls / triangles.

### D2. Buildings, props and plants (`js/world/models.js`, `js/world/desert/dressing.js`)

- 28 CC BY models from Sketchfab (credits in `CREDITS.md` and the in-game Credits screen); 27 used
  (the concrete barrier pack is kept but unused). Textures shrunk to 1024 px WebP; containers,
  Hesco cages, acacia, palm, driftwood and the oil tank simplified in Blender for repeating.
- `MODEL_DEFS` (models.js) gives each model its file, the parts used, the real-size scale (several
  were in centimetres or 10x/50x too big) and how it collides (one box, a box per part, a trunk).
  `ModelField` draws one InstancedMesh per model, material and group, hides groups by distance
  (`DIST` per graphics level) and adds merged box colliders.
- `dressDesert` places on Blue's half and copies everything turned round (point-symmetric):
  old town on the hill (about 230 houses with streets on both axes and a palm square), the two
  oasis villages (16 houses, a well, 34 palms each), the ports (container ship, two cranes,
  about 175 containers in colours, sheds, oil tanks, fishing boats, driftwood on the beaches), the
  refineries (storage tanks, oil tanks, fences, towers), the bases (T-wall front with a gate gap,
  fences, watchtowers, barracks, containers, crates, sandbag positions), cover at the points, and
  plants (about 31,000 sagebrush, 30,000 dry grass clumps, 2,500 agaves, 370 acacias, palms
  along the wadis). Nothing on roads, spawns, flags, runways, aprons or depots; all map checks pass.
- Buildings are solid (no interiors yet): walls stop soldiers and bullets.
- Worst views measured (draw calls / triangles): Low 158 / 838k, Medium 248 / 1.29M,
  High 305 / 1.68M (town street; most other views 1.1-1.2M). Loading about 3.3 s.

## 3. Humvee

Raycast suspension, four-wheel drive, about 110 km/h, getting in and out, roof gunner seat, a
basic deploy menu. A placeholder body until the owner's model arrives.

## 4. Tank, RPG-7 and repair tool

Tracks with neutral steering, suspension, turret and gun limits with a stabiliser, shells with drop
and a range assist, armour by facing, damage and rigid-body wrecks. The RPG-7 and the repair tool
for soldiers. A placeholder until the owner's model arrives.

## 5. Jet flight only (test area)

F/A-18 and A-10 fitted from their own measurements (facing checked with a marker and a side view).
Lift, stall, drag and thrust with assists. Take off, fly and land on a test runway. The owner
confirms the feel before any weapons go on.

## 6. Jet weapons and damage

Guns, IR missiles and flares, bombs, rockets, the A-10's cannon, damage by part, ejecting with a
parachute.

## 7. Objectives and the Red vs Blue loop

Strength bars, capture points, the points economy, the full deploy menu, kill feed and banners,
scoreboard, end screen. Time to first contact measured (target: about 2 minutes).

## 8. Bots

Soldier, humvee, tank and jet bots (jets take off and land), filling each team to about 12.

## 9. War-torn visuals and polish

Craters, ruins, wrecks, smoke and fire, distant shelling, prop models. Budget checked again.
Polish: a real first-person rifle model and hands in place of the placeholder (from a model the
owner sends, checked like every other model), better muzzle flash and smoke, the RPG-7 model,
and the soldier, tank and humvee models wherever placeholders are still in use.

Playtest notes from phase 1: movement and gun handling feel right. Muzzle flash covered the sight
while aiming (fixed: a smaller, dimmer flash below the red dot).

## 10. Online

Shared server and private rooms, seats for friends, a `?hblroom=` test room. Tested with two
browsers, then by the owner with a friend.

## 11. Touch controls

Stick and buttons on foot and in vehicles, throttle slider for jets, strong assists.

## 12. Release

A button on Havoc Bay's title screen, What's New, README and credits. Ask the owner before Island
Front is retired.
