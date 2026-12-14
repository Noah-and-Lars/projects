# What happens when you tap your card? (explainer video)

A ~25 second vertical video (1080x1920, 30 fps) in the series' pixel-art look, made entirely by
code. An everyday object opened up, like the robot vacuum one: a contactless bank card tapped on
a shop's card reader, seen through (x-ray) to show the hidden antenna and chip.
(Not the same as `smartphone-explainer/`, which is about tapping a phone screen.)

**Status: checkpoint 1 (plan, fact check, model sheets). Waiting for the person's OK.**

## Story (plan, ~25 s)

| Time | What happens |
| --- | --- |
| 0-2 s | A hand taps a card on the café's reader: beep, four green lights, green tick. Title "WHAT HAPPENS WHEN YOU TAP YOUR CARD?" and hook line "IT HAS NO BATTERY" inside the first second, the card already moving on frame 1. |
| 2-8 s | 1 THE HIDDEN ANTENNA: the card turns see-through: a coil of fine wire looped round inside the edge, joined to a tiny chip under the gold contacts. |
| 8-14 s | 2 POWER FROM THIN AIR (the "wait, what?"): the reader's coil makes an invisible magnetic field; near it, the card's coil picks up enough energy to run the chip for a moment. Too far away (more than a few cm) and nothing happens. |
| 14-19 s | 3 A ONE-TIME CODE: the chip makes a code that only works for this payment; the next tap gets a new one, and a copy of an old one is turned down. |
| 19-23 s | 4 THERE AND BACK: the request goes shop -> payment network -> your bank and the answer comes back, usually in under 2 seconds: APPROVED on the reader. |
| 23-25 s | "CARD, PHONE OR CASH?" with a drawn arrow, then back into the tap so it loops. |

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

## Where things live

- `src/cafe.js`: the café: front counter (wooden slats, stone top), glass case of pastries, the
  till, back counter with coffee machine and grinder, shelves, chalk menu, hanging lamps, window.
- `src/person.js`: blocky people in the series' look (after `buildPerson` in `red-team-explainer`),
  with two-part arms that reach for a point and hands that close round the card.
- `src/card.js`: the card. Both faces are drawn pictures painted by the shader onto one box (no
  stickers on top to flicker); inside: the coil (one spiral of wire with a little bridge), the
  chip module and its two pads, and dots of current running round the coil.
- `src/reader.js`: the reader in its cradle: printer with a receipt, four contactless lights, a
  screen drawn every frame (status bar, amount, "TAP CARD", "CARD READ / PLEASE WAIT", "APPROVED"),
  15 keys with printed labels, card slot, and the magnetic field.
- `src/route.js`: the little town: café, the payment network's building, the bank, the glowing
  line and the payment block that travels along it.
- `src/scene.js`: poses everything from a plain description (a "state"); `src/sheets.js` is the
  list of model sheets; `src/shots.js` / `src/timeline.js` will hold the video's timing.

## Making the model sheets

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p   # cloud: Playwright is already installed
sh tools/sheetcheck.sh
```

writes the sheets to `out/sheets/` and joins them six to a page (`check-1.png` ...).
