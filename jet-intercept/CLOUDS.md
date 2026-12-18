# Cloud plan (everything above the clouds)

The planes cruise at z = 0. The cloud deck's top is 420 m below (`timeline.DECK_TOP`), so every
camera that looks even a little down sees only cloud. Nothing else is ever below: no ground, no city.

| Where | What | How | Cost |
| --- | --- | --- | --- |
| The whole deck below, all shots | a sea of cloud tops to the horizon | **Shaped deck** (`clouds.deck`): a 64 km mesh of round cumulus domes on domes (1.7 km swells, 650 m heads of mixed height with gaps, 210 m puffs, 70 m curls, up to about 275 m tall; heads build up or thin out over 2.6 km regions and the puffs cluster, so no two areas look alike (round 6: the even grid read as one cloud copy-pasted); the lobe bump strength also varies by area; vertices dense near the action), lit by the low sun (3 deg wide, so shadow edges are soft) so tops catch light and domes throw shadows; creases between domes smoothed; cauliflower lobes on the tops (warped smooth-Voronoi paraboloid bumps at ~200, ~60, ~20 and ~7 m, the small ones weaker so close shots don't look pitted; creases a little bluer); white, with gold only where the sun hits (round 5 read as beige sand dunes); a weak sky-blue glow fills the shadow sides and 25 % translucency lets light through the edges (round 4 read as snow drifts); hollows bluer by height, pale blue haze from 0.5 km; a flat plane under it to the horizon. No picture needed | cheap (no volume) |
| Sky above | clear deep sky at altitude | Blender's physical sky (Nishita / multiple scattering) at 6 km, plus the sun lamp | cheap |
| Big clouds standing out of the deck (shots 1, 2, 7) | cumulus towers on the horizon | **Plates** (`clouds.towers`): CC0 cumulus photos with the blue sky keyed out in code, on 14 image planes 9-16 km out, 1.3-2.7 km tall, bases sunk into the deck, always turned to the shot camera, hazed with distance, invisible to light and shadow | cheap |
| Shot 3 (4-6 s) | the one cloud the chase camera and the lead fighter fly through | **The one volume:** `Cloud3`, 110 x 80 x 50 m, soft noise inside a rounded falloff, on the fighter's path at 5.1 s (`fx.cloud3`) | the dear shot: about 45-70 s a frame, 75 % size if needed |
| Shot 6 (13-17 s) | the burning C-17 dropping into the deck until it's swallowed | **Volume slab** (`clouds.slab`): 0.9 x 0.9 km, 260 m thick (hollows to dome tops), centred where the C-17 reaches the deck top (16.29 s, frame 494), filling a clear hollow cut in the deck there (flat within 260 m, domes back by 460 m) so the chase camera can follow it down; clear above DECK_TOP + 20 m and full by DECK_TOP - 40 m, so the plane is swallowed over frames 494-508; fading at its sides; lit from inside (white-grey emission) and by the engine fire | medium; only shot 6 sees it |
| Shot 7 end (20-21 s) | the fade back to frame 1 | a cloud card (one of the plates) wiping across the frame, then the frame-1 picture (the loop) | cheap; not built yet |

Sun: low and gold (9 degrees up, 3 degrees wide), from front-left of the cameras; the clouds stay white, gold only on the lit tops.

## No HDRI
High Command asked for an 8K Poly Haven HDRI above a cloud deck. Poly Haven (checked 16 Dec 2026, all
301 sky HDRIs) and ambientCG have none taken from above the clouds: all are from the ground, with
ground or overhead clouds that would look wrong at altitude. So the sky stays Blender's physical
sky and the deck is procedural. No HDRI is downloaded.

## Cloud photos (all CC0, Wikimedia Commons, by W.carter)
Downloaded on 16 Dec 2026 with the person's OK, into `<models>/clouds/` (never into the repo), as
Wikimedia's 2560 px copies (the full-size files were refused with "too many requests"; the plates
only use 2048 px). Saved as `Cumulus_congestus_over_Gaseberg_N.jpg`, about 0.7-0.8 MB each.
The cut-outs are cached in `<models>/clouds/keyed/`.

| Photo | Used | Source |
| --- | --- | --- |
| Cumulus congestus over Gåseberg 1 | no: its cut-out falls apart into loose pieces (`clouds.SKIP`) | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_1.jpg |
| Cumulus congestus over Gåseberg 2 | yes: one clean tall tower | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_2.jpg |
| Cumulus congestus over Gåseberg 3 | yes: smaller tops | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_3.jpg |
| Cumulus congestus over Gåseberg 4 | yes: a clean line of tops | https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_4.jpg |

CC0 needs no credit; the video credits them anyway: `Cloud photos: W.carter (CC0, Wikimedia Commons)`.

How the sky is cut out (`clouds.key_sky`): a blue-screen key on blue minus red, against each photo's
own sky colour; small holes inside a cloud are filled back. The shadowed blue-grey cloud bases are
about as blue as the sky, so where they touch open sky they get cut too. That's why each tower sinks
35 % of its height into the deck: seen from above the clouds only the sunlit tops show anyway.

## Built so far (16 Dec)
Deck, slab, towers (14 plates from 3 photos) and `Cloud3` are in the build (about 10 s on the
processor). Checked: every plate turns to the shot camera; 1-2 towers are in frame in shots 1, 3, 6
and 7. Not yet seen in a render. To tune at the stills: deck bump, haze, plate brightness, tower
count and places.