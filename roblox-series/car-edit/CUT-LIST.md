# Car edit – cut list (shots v2)

Total is 16.0 s and it loops: shot 17 is the same move as shot 1. The start times are placeholders. Snap each one to a beat of "Play Date" (slowed + reverb) and change only the first number of the matching line in `CE_Shots`.

| # | Start (s) | Length | Shot | Move |
|---|---|---|---|---|
| 1 | 0.0 | 1.2 | Low hero on the hood, dummy sitting, floor reflection | Sideways slide, moving from frame 1 |
| 2 | 1.2 | 0.8 | Driver's side at wheel height, door to rear wheel, floor reflection | Slide front → back |
| 3 | 2.0 | 0.8 | High over the hood | Sideways slide |
| 4 | 2.8 | 1.0 | Dummy on the hood, chest height (light depth of field) | Sideways slide |
| 5 | 3.8 | 0.7 | Rear three-quarter, rim light, tail lights | Sideways slide |
| 6 | 4.5 | 0.5 | Front wheel close-up (depth of field) | Slide along the wheel |
| 7 | 5.0 | 1.4 | Walk starts: waist-height follow, hand on the paint, footstep ripples | Tracks with the dummy |
| 8 | 6.4 | 1.0 | Walk: low follow, ripples and droplets | Tracks with the dummy |
| 9 | 7.4 | 0.8 | Hand on the paint over the wheel, waist height (depth of field) | Slides with the hand |
| 10 | 8.2 | 0.8 | Top-down crane over the roof | Sideways slide |
| 11 | 9.0 | 1.0 | Three-quarter profile (door, mirror) | Long sideways slide |
| 12 | 10.0 | 0.6 | Tail light (depth of field) | The one push-in |
| 13 | 10.6 | 1.0 | Dummy on the hood from the passenger side | Sideways slide |
| 14 | 11.6 | 0.8 | Rear, low | Sideways slide |
| 15 | 12.4 | 1.0 | THE wide: light strips + reflections (the only shot with the strips in frame) | Sideways slide |
| 16 | 13.4 | 1.2 | Dummy head and shoulders (depth of field) | Sideways slide |
| 17 | 14.6 | 1.4 | = shot 1 (loop) | Same as 1 |

The walk clip runs from 5.0 s to 8.35 s and spans shots 7–9. If those cuts move, also change `WALK_START` in `CE_Shots`.

**Water floor:** footstep ripples (3 rings + droplets per foot-down) show in shots 7–9. Slow drip rings drift out from the tyres in the hood shots.

## Badge & detail inserts (BMW, proposed — not yet in `CE_Shots`)

Short 0.5–1 s close slides, sideways. Eye → look in studs, car nose at −Z. Tested in full quality 19 Dec.

| Insert | Eye | Look | FOV | Status |
|---|---|---|---|---|
| Grille "M4 CSL" badge | (−1.6, 1.95, −8.3) | (−0.5, 1.69, −6.71) | 22 | Good: modelled lettering, reads sharp |
| Headlight DRL | (−3.6, 2.15, −8.6) | (−1.9, 1.92, −6.2) | 24 | Good |
| Brake caliper through spokes | (−6.4, 1.25, −2.7) | (−2.4, 1.0, −4.39) | 28 | Good |
| Tail light | (−3.8, 2.7, 9.6) | (−1.6, 2.45, 6.3) | 26 | Good |
| Exhaust tips | (2.4, 0.75, 9.6) | (0.6, 0.9, 6.7) | 26 | Good (dim; a slide catching the rim light helps) |
| Roof line | (−3.6, 5.6, −2.8) | (0, 3.9, 1.5) | 32 | Good. Note: roof is painted body, not carbon; no wing on this model |
| Nose / hood roundel | (−1.5, 2.55, −8.4) | (0, 2.0, −6.6) | 24 | BLANK: plain black disc, no artwork. Needs a sharper decal |
| Boot "M4 CSL" + roundel | (0.4, 2.95, 8.6) | (0.6, 2.67, 6.64) | 18 | BLACK ON BLACK: barely visible. Needs a decal or chrome recolour |
| Wheel centre cap M | (−4.1, 1.05, −4.1) | (−2.58, 0.99, −4.39) | 16 | BLANK: plain cap. Needs a decal |

Note: the BMW roundel is on the nose (above the grille), not the bonnet top.
