# Cloud plan (everything above the clouds)

The planes cruise at z = 0. The cloud deck's top is 420 m below (`timeline.DECK_TOP`), so every
camera that looks even a little down sees only cloud. Nothing else is ever below: no ground, no city.

| Where | What | How | Cost |
| --- | --- | --- | --- |
| The whole deck below, all shots | a sea of cloud tops to the horizon | **Procedural deck** (`clouds.deck`): an 80 km plane at the deck top with two noise layers (about 2 km lumps, 150 m puffs) as bump and shading, hollows bluer and darker, fading to the horizon haze with distance. No picture needed | cheap (no volume) |
| Sky above | clear deep sky at altitude | Blender's physical sky (Nishita / multiple scattering) at 6 km, plus the sun lamp | cheap |
| Big clouds standing out of the deck (shots 1, 2, 7) | cumulus towers on the horizon | **Plates** (`clouds.towers`): CC0 cumulus photos with the blue sky keyed out in code, on 14 image planes 9-16 km out, 1.3-2.7 km tall, bases sunk into the deck, always turned to the shot camera, hazed with distance, invisible to light and shadow | cheap |
| Shot 3 (4-6 s) | the one cloud the chase camera and the lead fighter fly through | **The one volume:** `Cloud3`, 110 x 80 x 50 m, soft noise inside a rounded falloff, on the fighter's path at 5.1 s (`fx.cloud3`) | the dear shot: about 45-70 s a frame, 75 % size if needed |
| Shot 6 (13-17 s) | the burning C-17 dropping into the deck until it's swallowed | **Thin volume slab** (`clouds.slab`): 1.6 x 1.6 km, 140 m thick, centred where the C-17 reaches the deck top (16.29 s, frame 494), thicker toward the bottom and fading at its sides; the deck plane runs through it so its hard surface is hidden | medium; only shot 6 sees it |
| Shot 7 end (20-21 s) | the fade back to frame 1 | a cloud card (one of the plates) wiping across the frame, then the frame-1 picture (the loop) | cheap; not built yet |

Sun: low and warm (24 degrees up), from front-left of the cameras.

## No HDRI
High Command asked for an 8K Poly Haven HDRI above a cloud deck. Poly Haven (checked 16 Dec 2026, all
301 sky HDRIs) and ambientCG have none taken from above the clouds: all are from the ground, with
ground or overhead clouds that would look wrong at altitude. So the sky stays Blender's physical
sky and the deck is procedural. No HDRI is downloaded.

## Cloud photos (all CC0, Wikimedia Commons, by W.carter)
Downloaded only with the person's OK, into `<models>/clouds/`, never into the repo. The cut-outs are
cached in `<models>/clouds/keyed/`.

| File | Size | Source |
| --- | --- | --- |
| Cumulus congestus over Gåseberg 1.jpg | 4925 x 2770, 5.2 MB | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_1.jpg |
| Cumulus congestus over Gåseberg 2.jpg | 4662 x 2623, 5.2 MB | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_2.jpg |
| Cumulus congestus over Gåseberg 3.jpg | 4356 x 2995, 5.2 MB | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_3.jpg |
| Cumulus congestus over Gåseberg 4.jpg | 4481 x 2987, 6.3 MB | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_4.jpg |

All four are towers against clear blue sky with no ground in the frame. CC0 needs no credit; the
video credits them anyway: `Cloud photos: W.carter (CC0, Wikimedia Commons)`.

## Built so far (16 Dec)
Deck, slab, towers and `Cloud3` are in the build (about 9 s on the processor). The towers were
tested with a made-up test picture: the sky keys out cleanly and every plate turns to the shot camera;
1-2 towers are in frame in shots 1, 3, 6 and 7. Not yet seen in a render. To tune at the stills:
deck bump, haze, plate brightness, tower count and places.
