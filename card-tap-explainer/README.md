# What happens when you tap your card? (explainer video)

A 24 second vertical video (1080x1920, 30 fps) in the series' pixel-art look, made entirely by
code. An everyday object opened up, like the robot vacuum one: a contactless bank card tapped on
a shop's card reader, seen through (x-ray) to show the hidden antenna and chip.
(Not the same as `smartphone-explainer/`, which is about tapping a phone screen.)

**Status: approved (draft 1).** The finished video and its cover are copied to `instagram-ready/`
with `node tools/instagram.js`. (Model sheets were approved with two fixes: a much bigger "IT HAS NO
BATTERY" on the title frame, and plain blocky faces; the barista smiles at APPROVED.)

## Story (24 s, 12 bars at 120 beats a minute)

| Time | What happens |
| --- | --- |
| 0-2 s | Real speed. Frame 1: the card is already coming down on the café's reader. Four green lights, BEEP, the screen turns green: APPROVED. Title "WHAT HAPPENS WHEN YOU TAP YOUR CARD?" and the big yellow hook "IT HAS NO BATTERY" inside the first second. |
| 2-8 s | 1 THE HIDDEN ANTENNA (slowed down): the customer holds the card up, it turns see-through (pale plastic, so nothing behind it gets in the way): a coil of wire round the edge and the chip. Fact box, then a zoom box and a fly-in to the chip and the coil's two ends. |
| 8-14 s | 2 POWER FROM THIN AIR: back over the reader, its magnetic field appears (loops of moving dashes). At 12 cm: "TOO FAR", no power. The card comes down; at about 2.5 cm the coil lights up, current runs round it, the chip turns on: "POWER!". Gauges show the gap and the chip's power. Facts: the reader's field powers the chip; only within a few centimetres. |
| 14-18 s | 3 A ONE-TIME CODE: a stream of bits goes from the chip to the reader. A panel: THIS TAP code (tick), NEXT TAP a different code (tick), A COPY of the first code (cross). The four lights fill, BEEP, then a zoom box: "WHERE DOES IT GO?" |
| 18-21 s | 4 THERE AND BACK: a little model town: shop -> payment network -> your bank, a yellow block out, "OK?", a green block home. A stopwatch counts real time: 1.40 s. Fact: there and back in under 2 seconds. |
| 21-22 s | Back at the counter: APPROVED on the reader. |
| 22-24 s | "CARD, PHONE OR CASH?" with a bobbing arrow over the smiling barista, then the camera swings back to the opening shot; the last frame joins the first. |

Simplified on purpose: the chapters show the tap slowed down (a tag in the corner says SLOWED DOWN /
REAL SPEED; in real life the card and reader talk for a fraction of a second); the coil is drawn with 4
thick turns; the stopwatch shows a typical time (1.4 s), not a measured one; the town has three stops
where the real route has a few more companies in it.

## Facts (typical, rounded; checked)

| Claim on screen | Checked figure | Notes |
| --- | --- | --- |
| It has no battery | Contactless cards are "passive": the reader's field powers them | The card's coil and the reader's coil work like a transformer (inductive coupling). Standard: ISO/IEC 14443. |
| The antenna is a coil round the edge | A few turns of fine wire (or etched metal) inside the card's plastic, joined to the chip module | Drawn with 4 turns and thicker than real (real wire is about a tenth of a millimetre). |
| The field | 13.56 MHz: it flips direction 13.56 million times a second | Shown as loops of moving dashes, the textbook picture of a coil's field. |
| Works only within a few centimetres | Payment readers are built to work up to about 4 cm | The field gets weak very quickly with distance; "a few centimetres" is safe wording. |
| A one-time code | For each payment the chip makes a cryptogram from its secret key, a counter that goes up every time, and a random number from the reader | A copied code fails because the bank has already seen that counter. Simplified on screen to "works for this payment only". |
| There and back in under 2 seconds | Card-to-reader talk takes a fraction of a second; the online check usually takes a second or two, often less | Sources say "a few seconds" down to "sub-second". The plan said "about 2 seconds"; changed to "under 2 seconds" to stay true. |
| Shop -> payment network -> your bank | The shop's payment company passes the request through the card network to the bank that issued the card | Simplified to three stops. Some small payments can be approved by the card and reader alone; most go online. |

Sources: Wikipedia "ISO/IEC 14443"; Analog Devices application notes "Secure Microcontrollers NFC
Overview" and "MAX32560 Contactless PCD Application Note (EMV 3.0 Level 1)" (4 cm operating volume,
field-powered cards); University of Cambridge security papers on EMV cryptograms (ARQC, the
transaction counter and unpredictable number); Stripe's guide "Card authorisation explained" and a
FIS switch white paper for authorisation times.

Only "what it does and why": nothing about copying, skimming or getting round any of it.

## No brands

The card is made up: a plain blue card with a little white emblem, "DEBIT", an obviously fake
number (1234 5678 9012 3456) and "A CUSTOMER". No bank, no card network logo. The "tap here" sign is
three plain arcs, not any official symbol. The reader, café, menu (plain words and prices) and the
little town have no names.

## Caption

> Your bank card has no battery. So how does tapping it pay for your coffee?
>
> 1. A coil of wire is hidden round the edge of the card, joined to a tiny chip
> 2. The reader makes an invisible magnetic field, and that field powers the chip. It only works within a few centimetres
> 3. The chip makes a one-time code that only works for this payment, so a copy of it is useless
> 4. The request goes from the shop to your bank and back, usually in under 2 seconds
>
> Card, phone or cash? 👇
>
> Made with AI.
>
> #contactless #tapandpay #howitworks #nfc #payments #tech #engineering #explained #pixelart #didyouknow

## Where things live

- `src/cafe.js`: the café: front counter (wooden slats, stone top), glass case of pastries, the
  till, back counter with coffee machine and grinder, shelves, chalk menu, hanging lamps, window.
- `src/person.js`: blocky people in the series' look (after `buildPerson` in `red-team-explainer`),
  with plain block faces (eyes with a glint, brows, a mouth that can smile), two-part arms that reach
  for a point and hands that close round the card.
- `src/card.js`: the card. Both faces are drawn pictures painted by the shader onto one box (no
  stickers on top to flicker); inside: the coil (one spiral of wire with a little bridge), the
  chip module and its two pads, and dots of current running round the coil.
- `src/reader.js`: the reader in its cradle: printer with a receipt, four contactless lights, a
  screen drawn every frame (status bar, amount, "TAP CARD", "CARD READ / PLEASE WAIT", "APPROVED"),
  15 keys with printed labels, card slot, and the magnetic field.
- `src/route.js`: the little town: café, the payment network's building, the bank, the glowing
  line and the payment block that travels along it.
- `src/scene.js`: poses everything from a plain description (a "state"); `src/sheets.js` is the
  list of model sheets; `src/timeline.js` holds every time and word, `src/shots.js` turns a moment into a
  state (camera keys, the card's path, the screen), `src/hud.js` draws everything on top.

## Sound

`tools/music.js` makes the soundtrack from maths alone (a chiptune in E minor, 120 beats a minute, read
from the same timing file as the picture): the reader's beep (a clean high E) and an approved chime, a low
electric hum while the field is on, two low notes for "too far", a rising zip into a big hit at POWER!,
quick data chirps in key while the code is sent, whooshes out to the bank and home.

## Making the video

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p   # cloud: Playwright is already installed
node tools/music.js && node tools/render.js final && node tools/check.js
```

`python3 tools/flicker.py` counts flicker; `node tools/render.js at 12.5` makes a still.

## Making the model sheets

```bash
sh tools/sheetcheck.sh
```

writes the sheets to `out/sheets/` and joins them six to a page (`check-1.png` ...).
