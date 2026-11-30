# Havoc Bay: Land Battle — phased plan

One phase at a time. Each phase ends with a short playtest checklist for the owner, and the next
phase starts only after the owner's feedback. After each phase: no console errors on Low, Medium
and High, then a commit.

| # | Phase | Status |
|---|---|---|
| 1 | Mode setup, test terrain, on-foot player and rifle | Done (owner playtested 2026-11-30) |
| 2 | Full map layout | – |
| 3 | Humvee | – |
| 4 | Tank, RPG-7 and repair tool | – |
| 5 | Jet flight only (test area) | – |
| 6 | Jet weapons and damage | – |
| 7 | Objectives and the Red vs Blue loop | – |
| 8 | Bots | – |
| 9 | War-torn visuals | – |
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

## 2. Full map layout

- 20 x 20 km terrain with a 4 x 4 km battle zone: farmland, villages, river and bridges, ruined
  town, bases with runways, 5 capture points, spawns.
- Chunked terrain with levels of detail; instanced trees, hedges and buildings.
- Automatic checks: every road's grade, width and clearance; bridge widths; spawns clear of props;
  draw calls and triangles within budget.
- The owner walks it and flies over it with a debug camera.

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
