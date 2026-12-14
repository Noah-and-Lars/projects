# How does a hard drive work? (explainer video)

A 25 second vertical video (1080x1920, 30 fps) in the series' pixel-art look, made entirely
by code. A shortened version of the microwave recipe: real speed, slow down while moving in,
three numbered steps, then back up to speed into the opening shot so it loops.
The title is on screen inside the first second.

**Status: checkpoint 1 (plan and model sheets).** No timing, words or music yet.

## Story (plan, cut to about 25 s)

The person asked for a shorter video ("people leave like halfway through"), so the plan is
about 25 seconds with fewer, punchier words on screen.

| Time | What happens |
| --- | --- |
| 0-2 s | Hook, already moving: the opened drive on the desk, disk spinning, arm flicking across. Title "HOW DOES A HARD DRIVE WORK?" and a hook line in the first second. |
| 2-8 s | 1 Spin + read: slowing down while the camera moves in. The disks turn 120 times a second; the arm jumps across in about a hundredth of a second (a coil between magnets swings it). |
| 8-16 s | 2 The centrepiece, in slow motion: the head floats about 3 nanometres up. Zoom out: a dust speck is a boulder, a hair a giant log. |
| 16-22 s | 3 The data: tiny magnets pointing up or down = 1s and 0s; the head flips them to write. |
| 22-25 s | Back to real speed with a quick flash of the parts' names, the arm parks, loop to the first shot. |

Comment prompt: "OLD DRIVE OR SSD?" with a drawn arrow pointing down.

## Facts (typical, rounded; checked)

| Claim | Figure used | Notes |
| --- | --- | --- |
| Spin speed | 7,200 turns a minute = 120 a second | Common desktop speed; laptops often 5,400, servers up to 15,000. |
| Disk edge speed | about 120 km/h | 95 mm disk: 0.30 m round x 120 a second = 36 m/s. |
| Platters | aluminium or glass, coated in a thin magnetic (cobalt alloy) layer, a hard carbon coat and a film of lubricant | Desktop drives: mostly aluminium. |
| Head height | about 3 nanometres (millionths of a millimetre) | Sources give "a few nm" (about 5 nm in 2011, lower now with heated heads). Drawn to scale in the close-up. |
| Hair | about 70,000 nm (0.07 mm) | Hair ranges roughly 20-180 micrometres. "Thousands of times" the gap is safe. |
| Dust speck / smoke particle | about 2,500 nm / about 500 nm | Fine dust and smoke particles; drives are sealed and filtered for this reason. |
| Arm movement | a coil between strong magnets (a "voice coil" motor); a typical jump about 10 thousandths of a second | Average seek on 7,200 rpm drives is about 8-12 ms; full stroke about 20 ms. |
| Heads | one on each side of every disk | 3 disks, 6 heads in the model. |
| Bits | tiny patches of magnetic grains pointing up or down (perpendicular recording) | Simplified: real drives store 1s and 0s as *changes* of direction, with error-correcting codes. |
| Parking | the heads rest on a plastic ramp off the disk's edge when stopped | Many (not all) desktop drives use ramps; others park on a zone near the middle. |
| Air | the head flies on the air dragged along by the disk | Some very large drives are filled with helium instead. |

Sources: Wikipedia "Hard disk drive", "Flying height", "Hard disk drive performance
characteristics"; drive makers' published spec sheets for seek times; UC Berkeley
Computer Mechanics Lab reports on head-disk spacing.

The drive, the computer and the desk are generic; no real brand is shown. The label on the
lid has only lines, a coloured stripe and a barcode.

## Set-up (Mac)

1. Install Node.js (the "LTS" version) from nodejs.org.
2. Install ffmpeg: `brew install ffmpeg`
3. In Terminal, inside this folder: `npm install`, then `npx playwright install chromium`.

## Making the model sheets

```bash
sh tools/sheetcheck.sh
```

writes 15 model sheets to `out/sheets/` and joins them six to a page (`check-1.png` ...).

## Where things live

- `src/drive.js`: the hard drive, in millimetres. Cast base, three platters on the spindle
  motor with its clamp, the arm stack (E-block, arms, suspensions, six heads), the coil and its
  magnet plates, the parking ramp, the flexible cable, the filter, the circuit board and
  connectors underneath, and the lid with its blank label.
- `src/desk.js`: the room: desk, anti-static mat, the computer with its side panel off (an empty
  drive bay), monitor showing a file copy, lamp, pegboard, clutter, the cables to the drive.
- `src/micro.js`: the two close-up worlds: the head flying over the disk (1 unit = 1 nanometre,
  with a smoke speck, a dust speck and a hair at real size) and the magnetic bits.
- `src/scene.js`: poses everything from a plain description (camera, disk angle, arm position,
  lid on or off, see-through parts), so sheets and video shots share it.
- `src/sheets.js`: the list of model sheets.
- `src/materials.js`, `src/pixelpass.js`: the look (four tones and dithering, outlines, see-through
  parts, glow; the platters have their own mirror shader whose reflection stays still while the disk turns).
