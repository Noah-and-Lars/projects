# How does face unlock work? (explainer video)

A ~24 second vertical video (1080x1920, 30 fps) in the series' pixel-art look, made entirely
by code. Same recipe as the hard drive video: title in the first second, numbered steps,
fly-ins instead of cuts into close-ups, an ending that loops.

**Status: checkpoint 1 (plan, fact check, model sheets). Waiting for the person's OK.**

No brands: the phone is made up (no logo, its own camera layout and lock screen), and the
video says "face unlock", never a product name.

## Plan (~24 s, 12 bars at 120 beats a minute)

| Time | What happens |
| --- | --- |
| 0-2 s | Night, a bedroom. A blocky person picks up their phone; a burst of dots sprays across their face. Title: "YOUR PHONE JUST FIRED 30,000 DOTS AT YOUR FACE". |
| 2-8 s | 1 THE DOTS: the camera flies to the top edge of the phone. Labels: dot projector, infrared camera, flood light, front camera. The dots fire; the flood light glows. Then the view switches to what the infrared camera sees: a grey face covered in white dots ("INVISIBLE TO YOU"). |
| 8-13.5 s | 2 THE 3D MAP: the dots bend over the nose and cheeks; the face turns into a coloured depth map (red = near, blue = far). |
| 13.5-18 s | 3 THE MATCH: the map becomes numbers and flies into the main chip; inside it, a walled-off vault holds the stored face map. They match: the padlock opens, the screen shows UNLOCKED. "1 IN A MILLION" chance a stranger gets in. |
| 18-22 s | 4 A PHOTO? A printed photo held up to the phone: the dots stay in neat rows, the depth map is one flat colour: LOCKED. Then the "wait, what?": "BUT AN IDENTICAL TWIN SOMETIMES CAN!" (a twin sits down, the phone opens). |
| 22-24 s | "FACE UNLOCK OR PASSCODE?" with a drawn arrow down to the comments, then back into picking up the phone (loop). |

Not to scale or simplified on purpose: the people are blocky (big heads), so the phone is
drawn about 2x real size to suit the hands; far fewer and bigger dots are drawn than the real
pattern has (so they show at this pixel size), and on the face they are arranged to trace the features
(the real pattern is an even scatter; this is a picture of what the 3D map captures); the dots are drawn red in the normal picture
although they are invisible infrared light; the depth map is drawn straight out from the face.

## Facts (typical, rounded; checked)

| Claim | Used on screen | Notes and source |
| --- | --- | --- |
| Number of dots | "30,000 DOTS" | The best-known system's maker said "more than 30,000 invisible dots" (Face ID Security Guide, 2017); its current support page says "thousands of invisible dots". Other phones with 3D face unlock used similar patterns (one maker advertised "over 30,000 points", another 15,000). Applies to phones with **3D** face unlock; cheaper "face unlock" uses only the selfie camera. If the person prefers the safest wording: "THOUSANDS OF DOTS". |
| The light is invisible | "INFRARED: INVISIBLE TO YOU" | Infrared dot projectors work at about 940 nm (laser makers' module data sheets; patents for structured-light projectors). |
| How the dots are made | "A TINY LASER, SPLIT INTO DOTS" | A small laser (VCSEL) shines through a patterned optical element that splits it into a dot pattern (dot projector data sheets, patents). |
| Flood light | "LIGHTS YOUR FACE IN THE DARK" | A flood illuminator lights the face with infrared so the infrared camera can see it in the dark; "works ... even in total darkness" (maker's support pages; Wikipedia "Face ID"). |
| Infrared camera | "READS THE DOTS" | It photographs the dot pattern and also takes a plain infrared picture of the face (maker's support page). |
| 3D map | "A 3D MAP OF YOUR FACE" | The dot pattern is turned into a depth map (security guide). |
| The match | "TURNED INTO NUMBERS, CHECKED IN A LOCKED PART OF THE CHIP" | The data is turned into a "mathematical representation" and compared inside a secure, walled-off part of the main chip; "This data never leaves the device", not sent to the maker or put in backups; face images are thrown away after use (maker's security guide, 2024). |
| Stranger's chance | "1 IN A MILLION" | "less than 1 in 1,000,000" for a random person (maker's support page, 2026). |
| Photos | "A PHOTO IS FLAT: NO DEPTH" | "always requires depth information, which isn't found in print or 2D digital photographs"; a separate check is also trained to reject photos and masks (maker's support and security pages). |
| Twins | "BUT AN IDENTICAL TWIN SOMETIMES CAN!" | "The statistical probability is higher ... for twins and siblings that look like you, and among children under the age of 13"; the maker recommends a passcode if that worries you (maker's support page). |
| Attention | (caption only) | It checks your eyes are open and looking at the phone (security guide). |

Sources: the maker's "About Face ID advanced technology" support page (support.apple.com/102381),
its Platform Security Guide pages "Biometric security" and "Facial matching security", the 2017
Face ID Security Guide; Wikipedia "Face ID"; dot projector module data sheets and patents for
structured-light projectors. (Names appear here only as sources; nothing in the video names a brand.)

The video explains what it does and why. It gives no tips on fooling it.

## Model sheets

```bash
sh tools/sheetcheck.sh
```

writes 17 model sheets to `out/sheets/` and joins them six to a page (`check-1.png` ...).

## Set-up (Mac)

1. Install Node.js (the "LTS" version) from nodejs.org.
2. Install ffmpeg: `brew install ffmpeg`
3. In Terminal, inside this folder: `npm install`, then `npx playwright install chromium`.

## Where things live

- `src/room.js`: the bedroom at night (bed, bedside table and lamp, window with the night sky and
  rooftops, curtains, framed print, shelf, wardrobe, rug, plants), in metres.
- `src/person.js`: the blocky person and the arm solver; the head is a cube with slightly bevelled edges,
  plain blocky features (block eyes, brows, a mouth line) and one small cube nose, so the dots still bend and the depth map has a nearest point.
- `src/phone.js`: the made-up phone in millimetres: frame, frosted back with two cameras, the
  screen (lock screen, unlocked, home screen, "not recognised"), the pill-shaped cut-out with the
  infrared camera, flood light, proximity sensor, front camera and dot projector, and inside: battery,
  board, main chip, memory, the face unlock module.
- `src/die.js`: the close-up inside the main chip: cores, graphics, memory, and the vault with the
  stored face map and a padlock.
- `src/materials.js`: the look. Night light (a cool room, a warm pool round the lamp, a cool pool
  round the phone screen, stepped and dithered), the infrared view, and the dots: a pattern fixed in
  the projector's angles, so the dots land where real rays would, bend over a nose and stay in neat
  rows on a flat photo. On the face, extra rows of dots trace the features (round the eyes, brows and
  mouth, over every side of the nose block, along the jaw) so the face can be read from the dots alone,
  as the person asked; the regular pattern is thinned out there. The eyes, brows and mouth are small raised
  blocks, so they show in the depth map, which colours bands by distance straight out from the face.
- `src/scene.js`: poses everything from a plain description; `src/sheets.js`: the model sheets.
