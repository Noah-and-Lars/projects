# Model check (16 Dec 2026)

Done in Blender 5.2 in the background, on the processor only (no renders). Credits are in `../MODEL-LIBRARY.md`.

## F-22 ("F22 Raptor FREE" by NLM, CC BY 4.0)
- Licence file came with the download; Sketchfab page: CC BY 4.0, free download, the author's own model, not AI-tagged, nothing says it comes from a game.
- glTF, 86.6k triangles, 176 nodes (84 meshes), 26 materials. Z is up, the nose points to -Y.
- **Scale:** about 1/6.85 (2.76 m long, 2.02 m span): scale by 6.85 to the real 18.9 m.
- **Animation "Animation", frames 1-600, imports and plays:**

| Frames | What moves | Nodes |
| --- | --- | --- |
| 26-176 | gear retracts, gear doors shut | `Empty.003/004/005`, `Cylinder.013/018`, `Cube.048-052, 055/056/059/060` |
| 190-226 | an unknown part moves from beside the jet into it | `Circle_47` (mesh `Object_89`, material `material_11`) |
| 190-226 | weapons-bay doors open (4 doors, 2 bays) | `Cube.064/058/061/062` |
| 226-301 | the two missiles swing out on their rails | `Cube.068/069` (missile meshes `Object_141-143`, `Object_147-149`) |
| 301-351 | rails back in, doors shut | same |
| 371-576 | tails, ailerons and flaps move | `Empty.007-012`, `Cube.043/044` |

- For shot 4: play the gear-up part as the starting pose, hold the doors open (about frame 226), split one missile's three meshes into a separate object and fly it ourselves. The rails only swing out a little, so the drop is our own animation.
- Unknown part `Circle_47`: 2,308 triangles, 78 pieces, about 2.4 m tall at full size, parked 11 m to the side at frame 1. Check what it is on the first test still; hide it if it isn't useful.

## C-17 ("Boeing C-17B Globemaster III" by MirzaArrafiERV_45, CC BY 4.0)
- glTF, 98.6k triangles, already real size in metres (54.5 x 52.8 x 17.7 m), Z up, nose to +X. No animation.
- 46 objects, one per material (`body.*`, `cock.*`, `int*`, `glass`, `polygon.0`, ...).
- **Gear:** separate. `Object_41` is the nose gear; `Object_42-45` are the four main bogies (material `polygon.0`). Hide them for flight; the gear doors would still need closing.
- **Ramp:** not separate; it is part of the rear fuselage meshes (`body.2`, `body.3`, around x = -26 to -30 m). High Command: skip it (not in the story).
- Markings: in 7 of the 11 `body.*` textures; swapped for fictional ones by `blender/marks.py` (see `README.md`).

## Decisions (High Command, 16 Dec)
- No C-17 ramp. One missile drops (the right bay's); the other stays in its bay.
- The unknown part `Circle_47` is most likely ground equipment (a weapons loader): hidden. Confirm on the first still.
- The F-22's textures carry no real markings (checked: plain grey with weathering), so only the fictional rust-red insignia are added.
