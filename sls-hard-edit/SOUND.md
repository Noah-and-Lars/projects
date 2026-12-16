# Sound-effects plan (SLS hard edit, 72 beats = 28.8 s, 864 frames at 30 fps)

Sound effects only; the person adds the song in Instagram (it never goes in the repo).
Mix target: about **-21 LUFS integrated**, true peak no higher than **-1 dBTP**, done after the
picture is locked. Quiet enough that the song stays on top (at -13 LUFS effects drowned the song
on the race car). The effects lead only at the BOOM, where the song can duck 4-6 dB.
Sources: CC0 sounds only (for example Freesound with the CC0 filter), each noted with its link
before use; downloads need the person's OK. Or made from noise and tones in the edit (as on the
POV videos), which needs no download.

All frame numbers come from the one beat constant (150 BPM stand-in, one beat = 12 frames). When
the real song's tempo is known, the picture moves and these numbers move with it: re-read them from
`edit.timeline()` (or the shot table in the README), don't keep these.

## Rules for this video
- **The four poofs are the rhythm of part 1.** Each one is its own hit: the same family of sound
  every time, so the ear counts them (poof, poof, poof, poof), then the BOOM is far bigger.
- **Real-time sound in part 1, slow-motion sound in the BOOM.** The BOOM is shown at half speed:
  its sound is the real one pitched down about an octave and stretched, so it feels heavy.
- **Space is nearly silent.** Outside the rocket (shot 18) there is no air to carry sound: only a
  low drone and the faint thud of the separation through the picture. Onboard cameras (11, 16, 17,
  19) hear the structure: rumble and creaks through the metal, as in real onboard footage.
- **The loop**: the last frame's sound (a near-silent space drone) fades out into frame 1's frost
  hiss and pump hum, so the jump back to the pad is clean.

## Shot by shot

| Shot | Frames (time) | Sounds | Level / notes |
| --- | --- | --- | --- |
| 1 | 1-48 (0-1.6 s) | Bed under all of part 1: pump hum, frost venting hiss, a creak of cold metal. **POOF 1 at frame 25 (0.8 s)**: igniter crackle 3-4 frames before, then a deep "whump" with a hiss tail as the vapour bursts out, then the flame catching: a stuttering roar settling into a steady hiss-roar | Bed quiet (about -32 short-term); the poof about -18 |
| 2 | 49-84 (1.6-2.8 s) | Engine 1's steady roar (from below, more bass), ice pattering on metal | Roar about -24, sits under the next poof |
| 3 | 85-132 (2.8-4.4 s) | **POOF 2 at frame 109 (3.6 s)**: the same whump, a touch bigger (two engines now) | About -17 |
| 4 | 133-168 (4.4-5.6 s) | Breather: cold vapour streaming, a soft whoosh, the two engines further away (low-passed) | Drop back to about -26 |
| 5 | 169-216 (5.6-7.2 s) | **POOF 3 at frame 193 (6.4 s)**. The **water deluge** comes on at frame 211 (7.0 s): a rising rush of water | Poof about -16; the water rises under it |
| 6 | 217-252 (7.2-8.4 s) | The whole pad from far off: the water roaring, steam hiss, three engines as one distant roar (delayed and low-passed: far away) | About -24 |
| 7 | 253-300 (8.4-10.0 s) | **POOF 4 at frame 277 (9.2 s)**, the biggest of the four | About -15 |
| 8 | 301-360 (10.0-12.0 s) | THE WAIT: four engines steady and loud, a rising low swell under it, everything else thinning out; the last 4 frames (357-360) almost silent (a held breath) | Rising from -20 to -16, then the dip |
| 9 | 361-408 (12.0-13.6 s) | **BOOM at frame 361 (12.0 s)**, the drop: a huge low crack with a sharp front edge, then the solid boosters' tearing roar, all pitched down and stretched (half-speed shot); steel groaning as the arms swing clear; the hold-down release thunk | The loudest moment, about -10 short-term; the song ducks here |
| 10 | 409-456 (13.6-15.2 s) | Liftoff from below: crackling roar (the booster "crackle"), the ground shaking, water and steam blasting past; speeding up to real time as the shot does | About -13, coming down slowly |
| 11 | 457-504 (15.2-16.8 s) | Onboard (a): the roar through the structure, muffled and bassy; wind rush; rattles | About -18 |
| 12 | 505-552 (16.8-18.4 s) | Tower fly-by: the roar rising as the engines pass the lens (around frame 527, the slowest point), a doppler drop after | About -14 at the pass |
| 13 | 553-600 (18.4-20.0 s) | Long view: the roar arriving late and far (3 km: a low rumble with crackle), wind | About -20 |
| 14 | 601-648 (20.0-21.6 s) | Through the clouds: a soft rush as the rocket punches out of the layer (around frame 630), the roar thinning | About -20 |
| 15 | 649-696 (21.6-23.2 s) | Darkening sky: the roar fading as the air thins, wind dropping away to almost nothing | Down to about -28 |
| 16 | 697-732 (23.2-24.4 s) | Onboard (c): structure rumble; the boosters' roar **dying away** (tail-off) | About -24 and falling |
| 17 | 733-768 (24.4-25.6 s) | **Separation at frame 745 (24.8 s)**: a sharp double thud through the structure (the separation bolts, then the 16 motors' burst), metal scraping as the boosters let go | Thud about -16 |
| 18 | 769-816 (25.6-27.2 s) | Outside, in near vacuum: almost silent. A deep drone, the faint muffled thud of the separation still ringing | About -30 |
| 19 | 817-864 (27.2-28.8 s) | A booster's view: slow creaks of the empty booster tumbling, a lonely drone; fades out into frame 1's frost hiss for the loop | Down to about -32, matching frame 1 |

## Sync points (video frames)
- Poofs: **25, 109, 193, 277** (engines in the order front left, front right, back right, back left)
- Deluge on: 211
- **BOOM (boosters, flash): 361**
- Tower fly-by pass: about 527 (tune to the picture)
- Out of the cloud layer: about 630
- Booster tail-off: from shot 16 (697) to 744
- **Separation: 745**
- Loop: 864 back to 1
