# How does a hard drive work? (explainer video)

A 24 second vertical video (1080x1920, 30 fps) in the series' pixel-art look, made entirely
by code. A shortened version of the microwave recipe: real speed, slow down while moving in,
three numbered steps, then back up to speed into the opening shot so it loops.
The title is on screen inside the first second.

**Status: approved (draft 3).** The finished video is copied to `instagram-ready/` with `npm run instagram`.

## Story (24 s, 12 bars at 120 beats a minute)

The person asked for a shorter video ("people leave like halfway through"), so it is 24 seconds
with few words on screen.

| Time | What happens |
| --- | --- |
| 0-2 s | Real speed: the opened drive on the desk, disk spinning, arm flicking between tracks with little clicks. Title and "ITS HEAD FLIES 3 NANOMETRES UP" inside the first second. |
| 2-2.5 s | "SLOW DOWN": time slows while the camera moves in. |
| 2.5-8 s | 1 SPIN + READ, with no cuts: the camera flies down beside the disks (the wall fades see-through to show the stack of three, "120 TURNS A SECOND"), then up over the arm, which jumps across twice ("A HUNDREDTH OF A SECOND"). |
| 8-16 s | 2 HOW CLOSE? The camera flies in beside the head until it and the disk fill the screen; a yellow zoom box closes round it and grows to fill the screen; then the 3 nm gap drawn to scale (the same dark head over the same silver disk), then the camera pulls back: smoke and dust ("BOULDER!"), then a hair ("A GIANT LOG", over 20,000 times thicker than the gap). A zoom counter in the top bar runs from x1 to over x2,000,000 and back down. |
| 16-21 s | 3 WHERE'S THE DATA? Back to the whole drive from above, a zoom box on the disk under the head, then tracks of tiny magnets (up = 1, down = 0) slide under the head, which flips every bit it passes. |
| 21-22.5 s | The parts named in quick succession and the comment prompt "OLD DRIVE OR SSD?" with a bobbing arrow. |
| 22.5-24 s | Speeding back up into the opening shot; the last frame joins the first. |

**Feedback after the first draft**: the close-ups were confusing ("I don't know what I'm looking at"). Fix: every close-up now starts from something recognisable with no jump cuts, a zoom box shows the spot before each jump in scale, a small "YOU ARE HERE" picture of the whole drive (top left) marks the spot during close-ups, the close-up worlds use the same colours as the drive (dark head, silver disk) and the disk's inner layers were dropped.

Not to scale or simplified on purpose: "real speed" spins the disk about 3 turns a second as
drawn (the true 120 would look still at 30 frames a second); the bits close-up is drawn bigger
than the gap close-up; the arm's jumps are shown in slow motion.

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

## Caption suggestion

> Inside your hard drive, a head flies 3 nanometres above a disk spinning 120 times a second.
>
> 1. Mirror-smooth disks spin on a motor in the middle
> 2. An arm, swung by a coil between strong magnets, jumps across in a hundredth of a second
> 3. Its head floats on air 3 millionths of a millimetre up. A dust speck would be a boulder
> 4. The data is tiny magnets in the disk's surface: up = 1, down = 0
> 5. The head flips them to write and feels them to read
>
> Old drive or SSD? 👇
>
> Made with AI.
>
> #harddrive #hdd #howitworks #computer #tech #engineering #explained #pixelart #stem #didyouknow

## Set-up (Mac)

1. Install Node.js (the "LTS" version) from nodejs.org.
2. Install ffmpeg: `brew install ffmpeg`
3. In Terminal, inside this folder: `npm install`, then `npx playwright install chromium`.

## Making the video

```bash
npm run all
```

makes the music (`out/music.wav`), the video `out/final.mp4` and runs the checks (format, loudness, flashes).
`python3 tools/flicker.py` counts flicker every half second.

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
