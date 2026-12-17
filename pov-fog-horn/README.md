# POV horror: The Fog Horn

**Dropped by the person, 17 Dec 2026.** (Last state: draft 1 with sound, and a 13 s "down the hall" test scene in `src/shots.js` / `tools/sound-hall.js`.)

A ~32.5 s vertical POV horror short (1080x1920, 30 fps). Hollow Creek County, 1989. A made-up food company,
BrightHarvest Co., runs the radio. After the fog horn, nobody is outside... but Mom is calling from the porch.

Built from the engine of `pov-1-hour-sleep/` (blocky 3D in three.js, first person, hands and phone), in our
own blocky style. No logos or UI from any game. Everything is made by code in the cloud.

## Story (plan)

| Time | Shot | Words |
| --- | --- | --- |
| 0-2 s | Push towards the lit farmhouse window in the fog. Title HOLLOW CREEK, 1989. Fog horn. | RADIO: BrightHarvest reminds you: after the horn, nobody is outside. |
| 2-6 s | Dark kitchen, dinner for four, three empty chairs facing you, clock ticking. (Hidden for rewatches: two pinpricks and the smile, faint, high in the corner.) | |
| 6-10 s | The cordless phone rings (CALL FROM MOM); you pick it up. | MOM: Honey, I'm outside. Open the door. It's cold. |
| 10-14 s | The porch light comes on: the shadow of a tall thin figure on the wall; a long-fingered hand goes into its mouth; soft slow crunch. Shadow only. | |
| 14-16 s | The hand comes out shorter. Silence. | |
| 16-21 s | The peephole (fish-eye): one socket and pinprick far off ... gone ... back much closer; the smile stretches past the face, then closes. | AT THE DOOR: You never let me in anymore. |
| 21-25 s | Backing away; the radio switches itself on; the phone rings in your hand: CALL FROM HOME. | RADIO: If a loved one knocks after the horn, remember: you have already said goodbye. |
| 25-27.4 s | You answer; the screen lights dimly; zoom in: in its dark window your hood (no face) and a faint sliver of the face behind your shoulder. | YOUR VOICE: I'm already inside. |
| 27.4-28 s | Jump scare: the face fills the screen, off-centre, tilted. | |
| 28-29.5 s | It freezes: still, silent, staring straight at you. | |
| 29.5-31.5 s | Black: "It ate the thing you loved most." / "Then it learned to love you back." Distant fog horn. | |
| 31.5-32.5 s | Two pinpricks and the smile slowly appear in the black, then cut (loops to the farmhouse). | |

## The monster

- Body: tall (about 2.8 m), thin, near-black. Not blocks (the person asked for the shadow to be the creature's own
  shape): rounded bone-like limbs with knobby joints, a rib cage, a ridge of vertebrae, long jointed fingers, and
  the same head as the printed face, so its shadow shows skull, brow, nose, lips and the long hanging jaw.
- Face: a flat card in front of the head (the one deliberate exception to blocky faces) carrying a PRINTED face.
  The approved face ("A", after nine design rounds with the person's reference photos; techniques only, nothing
  copied): a human head sculpted in 3D as a distance field in a shader (`src/faceprint.js`: skull, brow, nose
  with nostrils, lips, cheekbones, chin, ears, neck), lit by one hard light with real shadows, then printed in
  black-and-white photocopy dots with scan lines and tape tearing. What is wrong with it: real eyes held open far
  too wide and staring into the lens, a lower face that is too long, a mouth cut too wide and hanging open (no
  teeth), dark trails running from the eyes, and thin stringy drips across the mouth and from the chin. The
  trails print grey, never red (`red: 0`): the person chose the black-and-white version, which keeps the
  no-blood rule. `node tools/render.js face` draws the face on its own; other looks tried along the way
  (stipple, big pixels, melt, stretch, ghost) are still switches in `faceprint.js`.
- Shadow: a shadow-casting light outside the tall kitchen window throws the figure's profile onto the wall.
- Reflection: a second camera on the phone's dark window looks back at you (a dark hood with a black opening:
  no face, ever) and the face behind your shoulder; shown faint and grainy.

## Rules kept

No gore, 13+. The trails from the eyes print grey, never red (the person chose the black-and-white face).
No player face anywhere: in the phone reflection you are a dark hood with a pure black opening.
Words clear of the right 12% and bottom 18%.
Flashes: none on purpose except the jump scare, which is one brightness step up (the face) and one down (the cut
to black); `tools/check.js` counts them. The loop back to the start is one more step.
Sound effects and synthesised voices only, no music (the song is added on Instagram).

## Sound

`tools/voices.py` makes the five spoken lines with Piper (free offline text-to-speech; the voice models are
public downloads and are not in this repository): an older man for the BrightHarvest radio, a woman for Mom
on the phone, the same woman lower and slower for the voice at the door, and a whisper (a voice with its pitch
removed) for "I'm already inside". Each line is paced to fit its window in `src/timeline.js`.
`tools/sound.js` makes everything else from maths and mixes it: the fog horn (near at the start, distant under
the end card), fog and room air, the wall clock, the phone's trill and clicks, radio crackle, the porch
light's click and hum, three soft slow crunches, a gentle tape glitch, the jump scare's hit, and the creature's
signature: a low hum with soft, slow, never-quite-regular clicks whenever it is near, and BONES: dry cracks,
knuckle-pop runs and creaks each time it moves (arm rising, jaw opening, leaning in at the peephole, behind you). 14-16 s is near silence;
the frozen stare is complete silence. Levelled to about -16 LUFS, peak under -1.5 dBFS.

## Code

| File | Job |
| --- | --- |
| `src/timeline.js` | All timing: shots, spoken lines, end card, phone, monster beats, jump scare, freeze, sound cues. |
| `src/house.js` | The farmhouse kitchen (table, chairs, wall, window, front door with peephole), porch, yard light, the farm from the road. |
| `src/monster.js` | The body, the jaw, the face card. |
| `src/faceprint.js` | The face: a sculpted 3D head in a shader, lit, then printed in dots; onto the card or straight onto the screen. |
| `src/hands.js` | Your hoodie arms and hands, the 1989 cordless phone (its screen mixes the LCD and the reflection), your hood (reflection only). |
| `src/shots.js` | What happens at time t: camera, hands, phone, monster pose, face, lights, fog. |
| `src/stage.js` | Puts a moment onto the 3D world; renders the phone reflection and the peephole fish-eye. |
| `src/frame.js` | One frame: old-tape look (blur, wobble, grain, scan lines, dark corners), grades (cold kitchen, black-and-white faces), jump scare, freeze, end card, subtitles. |
| `tools/render.js` | `stills`, `at <t...>`, `debug <t...>`, `face`, `preview`, `final`, `sound` (new sound on the rendered picture). `ONLY=<regex>` renders some stills. |
| `tools/voices.py`, `tools/sound.js` | The spoken lines and the soundtrack (see Sound). |
| `tools/check.js`, `tools/flicker.py` | Format, loudness, flashes, no red; flicker on layered flat things. |

Set-up in a cloud session: `npm install --no-save three@0.170` (Chromium and Playwright are already there);
for the voices `pip install piper-tts numpy` and the five voice models named in `tools/voices.py`.

    python3 tools/voices.py <folder with voice models>   # out/voice/*.wav
    node tools/sound.js                                  # out/sound.wav
    node tools/render.js final                           # out/final.mp4 (about 12 minutes)
    node tools/check.js && python3 tools/flicker.py

## Licences

Font: Inter (SIL Open Font License 1.1), in `assets/`.
