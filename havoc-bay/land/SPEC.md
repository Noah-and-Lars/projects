# Havoc Bay: Land Battle (working title) — spec

A combined-arms Red vs Blue mode for Havoc Bay: soldiers, humvees, tanks and jets on a big
farmland battleground. It replaces the earlier Island Front attempt (`havoc-bay/front/` on
`claude/island-front-rework`), which is left alone until the owner says this one has replaced it.

## Feel

"Battlefield on land", not DCS or Arma. Noticeably more realistic than the sea modes, still fun.

- **Realism:** believable weight and momentum, suspension, ballistics with drop, lift, drag and stall.
- **Fun:** no startup procedures, forgiving assists, quick respawns, punchy explosions, and fights that
  start within about 2 minutes of a match starting.

## Map

- 20 x 20 km world. Outside the battle zone it is low-detail farmland, mostly for jets to fly over.
- Ground battle zone 4 x 4 km in the middle: farmland and villages on rolling hills, a river with
  2-3 bridges, a ruined town in the centre, a ridge or two for tanks.
- Two main bases about 4 km apart, each with a runway and a vehicle depot.
- 5 capture points (villages). The nearest one is under 1 km from each base.
- Every road can be driven by a tank from end to end: grade at most 1 in 8, bridge decks at least
  12 m wide, a gate wherever a road meets a wall. Spawn spots are kept clear of props.

## Win condition

Each team has a strength bar at the top of the screen. It falls:

- while the enemy holds more capture points than you;
- when you lose units (bigger units cost more);
- when your base is shelled or bombed.

First team to zero loses. Otherwise the stronger team wins when the 15-minute clock runs out.

## Players and bots

- Single player with bots, and online play: one shared server plus private rooms with a code, up to
  8 humans. Supabase Realtime like the sea modes; the host's browser runs the match.
- Bots fill each team to about 12 a side, and real players take their places. Bots fight on foot,
  drive humvees and tanks, and fly jets with the same flight model as players (take off, strike, land).

## Units (the same for both teams, tinted by team)

| Unit | Seats | Weapons |
|---|---|---|
| Soldier | – | Rifle, RPG-7, repair tool for friendly vehicles |
| Humvee | Driver, roof gunner, 2 passengers | Roof machine gun |
| Main battle tank (modern) | Driver (also aims and fires), roof MG | Main gun (AP and HE), roof MG |
| F/A-18E/F (fighter) | Pilot | Gun, IR missiles, flares |
| A-10 (ground attack) | Pilot | 30 mm cannon, bombs, rockets |

- **Spawning:** a deploy menu at the start and after each death. Pick a unit and a spawn point (your
  base or any point your team holds) and appear in it, ready to go. Soldier and humvee are free;
  tank and jets cost points earned in play. Jets start on the runway, or in the air if you choose.
  Respawn takes about 6 seconds.
- **Cameras:** C switches between a chase camera and first person (tank gunner sight with zoom, jet HUD).
  On foot the default is first person.

## Jet speeds

Real flight physics at about half real speed, so the battle zone isn't crossed in seconds:

| Jet | Top speed | Cruise | Stall |
|---|---|---|---|
| F/A-18E/F | about 900 km/h | 600 km/h | about 200 km/h |
| A-10 | about 600 km/h | 450 km/h | about 180 km/h |

Final numbers come from the owner's playtest.

## Controls

Keyboard, mouse and gamepad in every phase. A basic touch layout is its own phase before release.
On foot: WASD move, mouse look, Shift sprint, Space jump, Ctrl crouch then prone (as in Havoc Bay),
left mouse fire, right mouse aim down sights, R reload, C camera, F3 performance overlay, Esc pause.

## Performance budget

- About 50k triangles per vehicle model.
- At most about 300 draw calls and 1.5 million triangles on High in the battle zone.
- Everything that repeats is instanced or merged.
- No console errors or shader warnings on Low, Medium or High.

## Models

- Only models whose licence allows it: CC BY, BY-SA or BY-NC (and NC-SA), made by the uploader.
  Never no-derivatives (ND), never models ripped from other games, never uploads with no credit to
  the maker. Credits by the maker's Sketchfab handle, listed in `CREDITS.md` and in the game.
- Every model is measured on its own (size, triangles, parts) and its facing is checked with a
  marker and a level side view before it is used. Stats come from the model shown.
- Used: F/A-18E/F (andertan, CC BY), A-10 (bohmerang, CC BY-NC-SA), missile and bomb collection
  (bohmerang, CC BY-NC-SA), RPG-7 (LongNguyen89, CC BY); props later.
- Still to come from the owner: a modern tank, a humvee and a light rigged soldier. Placeholders
  are used until they arrive.

## Code

- Its own folder (`havoc-bay/land/`) and page; no build step. Nothing else in Havoc Bay changes
  until release.
- ES modules, no globals. The only global is `window.HBLand`, on localhost only, for tests.
- Three.js r169 (`lib/three.module.min.js`) and the Rapier physics engine 0.14
  (`lib/rapier.es.js`), both pinned and kept in `lib/` with their licences.
- Normal multi-line code. Shaders are checked on every graphics level.
- Saves only in the player's browser: `havocbay.land.settings.v1` (and stats later), wrapped in
  try/catch.

## Version 1

Version 1 is every phase in `PLAN.md`. Until then the mode lives at `havoc-bay/land/` and isn't linked
from anywhere. At release Havoc Bay's title screen gets a button for it.

## Testing

Headless checks only catch errors. They never decide whether something feels right or is balanced:
the owner playtests every phase, and nothing is called working until the owner has tried it.
