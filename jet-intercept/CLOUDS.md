# Cloud plan (everything above the clouds)

The planes cruise at z = 0. The cloud deck's top is 420 m below (`timeline.DECK_TOP`), so every
camera that looks even a little down sees only cloud. Nothing else is ever below: no ground, no city.

| Where | What | How | Cost |
| --- | --- | --- | --- |
| The whole deck below, all shots | flat sea of cloud tops to the horizon | **Plate:** a sky picture of cloud tops seen from above (an HDRI with the clouds below its horizon) as the world, plus a large plane at the deck top with that picture's colours and soft procedural lumps for the near part | cheap (no volume) |
| Big clouds standing out of the deck (shots 1, 2, 7) | 3-5 tall cumulus towers in the far background | **Plates:** cloud photos with alpha on image planes facing the camera, 3-8 km away, sunlit side toward the camera | cheap |
| Shot 3 (4-6 s) | the one cloud the chase camera and the lead fighter fly through | **The one volume:** `Cloud3`, 110 x 80 x 50 m, soft noise inside a rounded falloff, on the fighter's path at 5.1 s (built, `fx.cloud3`) | the dear shot: about 45-70 s a frame, 75 % size if needed |
| Shot 6 (13-17 s) | the burning C-17 dropping into the deck until it's swallowed | a **thin volume slab** only where it goes in (about 1.5 x 1.5 km, 150 m thick, deck top fading into it), so it sinks into soft cloud rather than through a hard surface | medium; only shot 6 sees it |
| Shot 7 end (20-21 s) | the fade back to frame 1 | a **cloud card** (photo plate) wiping across the frame, then the frame-1 picture (the loop) | cheap |

Sun: low and warm (24 degrees up), from front-left of the cameras, matched to the plates when they're in.

## Needed from the person (downloads need their OK)
- One CC0 HDRI of a sunlit sky above a cloud deck (for example from Poly Haven, all CC0), at least 8K.
- Three to five CC0 photos of single cumulus towers against blue sky, cut out (alpha), for the far plates.
If no good plates turn up: a procedural deck (noise-shaped plane with a soft subsurface material) and
the slab volume alone, at a higher render cost.

## Built so far
The deck is a flat white stand-in plane at the deck top; `Cloud3` is in. The slab, the plates and the HDRI are not.
