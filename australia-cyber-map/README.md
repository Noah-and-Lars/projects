# Australia's cyber attack wave, on a map

A ~40 second vertical explainer (1080x1920, 30 fps) about the wave of cyber attacks on Australian
organisations in early December 2026. **First video in the new clean style**: smooth vector lines on
off-white paper, thin black outlines, one accent colour (red). No pixel art, no glow.

Status: **checkpoint 2 (full draft with sound)**. Style frames approved. Waiting for the person's OK.

## Story (planned timing, ~40 s)

| Time | What happens |
| --- | --- |
| 0-2.2 s | Title + counter racing to "25+ organisations hit in 10 days"; red pins pop at head offices. |
| 2.2-15.4 s | Day-by-day replay on a 1-11 December ruler: one card per organisation (plain-text name, what was confirmed). |
| 15.4-30 s | How they got in: four clean diagrams (fake message, unfixed hole, flood of fake traffic, steal then demand money). |
| 30-38 s | What to do today: four ticks. |
| 38-40 s | Back to the full red map, "Were you caught in one?", loops to frame 1. |

## Facts used on screen (researched 14 Dec 2026 — RE-CHECK ON POSTING DAY)

Live news. Company names are shown in plain text only (no logos). Pins sit at each organisation's
head-office city. No attackers, groups or countries are named (the Prime Minister said on 10 Dec there
was no indication of a foreign state actor).

| On screen | Claim | Confirmed by | Sources |
| --- | --- | --- | --- |
| "25+ organisations hit in 10 days" | More than 25 Australian organisations disclosed cyber incidents in the first ten days of December | Industry trackers (not an official count); shown with "COUNT: INDUSTRY TRACKERS" | UpGuard (10 Dec); IT Brief / SecurityBrief (11 Dec) |
| Title "Australia's cyber attack wave" | Deliberately NOT "worst month on record": that phrase is a media headline; the "record" claim (AISA, 10 Dec) is about **November** (25 attacks, tracker CyberSecurity Hunter) | — | AISA press release via Medianet (10 Dec) |
| WOOLWORTHS · 4 Dec · Sydney · ~14 million records | A database of about 14 million customer records accessed (names, birth dates, addresses, emails, phones, rewards numbers; no cards/passwords) | Company (ASX) | smartcompany.com.au (4 Dec); sbs.com.au/news/article/cyber-security-breach-woolworths-australia-post/es7w86go2 (10 Dec); ABC (11 Dec) |
| WOOLWORTHS · 8 Dec · hit again · online shopping shut | Second incident; online shopping and Everyday Rewards shut in AU/NZ, stores open | Company | SBS (10 Dec); Al Jazeera (9 Dec) "two attacks in less than a week" |
| MONASH IVF · 4 Dec · Melbourne · patient data copied, payment demanded | Patient data copied; hackers threatened to publish unless paid (the "18,000 patients" figure is the hackers' claim and is NOT used) | Company (breach); media (demand) | itnews.com.au/news/monash-ivf-says-hackers-used-social-engineering-to-copy-patient-data-630868 (7 Dec); ABC live blog (10 Dec) |
| REGIS HEALTHCARE · 4 Dec · Melbourne · staff + resident data, care not affected | Some employee, resident and visitor data affected; care not affected | Company (ASX) | Cyber Daily; Kalkine (ASX announcement) |
| AUSTRALIA POST · 8 Dec · Melbourne · ~5 million customers + staff records | About 5 million customers (names, addresses, emails) and staff records (figure varies 300k-388k, so no number shown) | Company | auspost.com.au/cybersecurityincident; itnews.com.au/news/australia-post-says-data-accessed-in-cyber-incident-630976 |
| NAB · 9 Dec · Melbourne · app down for hours, flood of fake traffic, no data taken | Denial-of-service attack took online and app banking down for hours; "not a cyber hack to steal data" ("~5 hours" is secondary, so "for hours") | Company (CEO, 10 Dec) | thenightly.com.au (10 Dec); forbes.com.au/news/innovation/nab-outages-no-data-breach-ddos-attack/ |
| BUNNINGS · 10 Dec · Melbourne · ~70,000 records, customers and suppliers | About 70,000 customer and supplier records (names, emails, some phones) | Company + Wesfarmers ASX | bunnings.com.au media release; itnews.com.au/news/bunnings-data-breach-impacts-70000-customers-and-suppliers-631034 (11 Dec) |
| QLD JUSTICE DEPT · 10 Dec · Brisbane · phishing + human error | Minister: early findings point to "a phishing scam and human error, not a system breach" | Queensland Government | statements.qld.gov.au/statements/106626 (10 Dec) |
| ATTORNEY-GENERAL'S DEPT · 10 Dec · Canberra · register accessed | Unauthorised access to the Family Dispute Resolution Practitioner Register (practitioners' contact details) | Federal Government | itnews.com.au/news/a-gs-dept-reveals-breach-of-practitioner-register-631056; ABC (11 Dec) |
| DAVID JONES · 11 Dec · Sydney · customer system breached, vouchers paused | Customer information system breached; reward voucher redemptions suspended | Company (via media) | itnews.com.au/news/david-jones-customer-information-system-breached-631063; 1News (12 Dec) |
| REGIONAL AUSTRALIA BANK · 11 Dec · Armidale · customer details may have been accessed | Contact, account and transaction details may have been accessed; core banking not compromised | Company (via regional/trade media) | netimes.com.au (11 Dec); Banking Day. Medium confidence |
| Diagram 2 "ASD warned of one being used right now" | ASD's ACSC critical alert (10 Dec) on an actively exploited flaw in widely used Microsoft software. No organisation officially linked to it, so the video does not link one | ASD | cyber.gov.au/alert/critical-vulnerability-in-microsoft-net-framework |
| Checklist | Watch for scams using your details; turn on multi-factor (2-step) log-in; unique passwords; use the company's own notice, not links | ASD/ACSC, OAIC, IDCARE | cyber.gov.au/guidance/recover-from-a-data-breach; oaic.gov.au "act quickly if you're affected by a data breach"; IDCARE (ABC, 11 Dec) |

Dates are the day each incident was made public. Head offices: Woolworths (Bella Vista, Sydney), Bunnings
(Melbourne; parent Wesfarmers is in Perth), NAB (Melbourne), Regional Australia Bank (Armidale, NSW).
Left out on purpose: names of hacker groups, the Monash "18,000" claim, Wikipedia-only figures.

**Posting day checklist**: re-check the count, Monash IVF (the 13 Dec deadline has passed), Woolworths'
final number, and any new attribution or official tally.

## Build

```bash
npm install --no-save world-atlas@2 topojson-client@3 @fontsource/inter@5 @fontsource/ibm-plex-mono@5
node tools/geo.js            # assets/australia.json (already in git)
node tools/render.js stills  # out/stills/*.png (checkpoint frames)
node tools/music.js          # out/music.wav + out/sfx.wav (LEVELS=1 prints loudness per 2 s)
node tools/render.js final   # out/final.mp4 + out/final-no-music.mp4 (about 1 minute)
node tools/check.js          # format, loudness, true peak, flash count
```

Sound: in-house, made from maths in `tools/music.js` (D minor, 120 BPM, 20 bars = exactly 40 s so it
loops): muted eighth-note bass, soft kick on every beat, ticking hi-hats, a dark pad, a quiet high
"alarm" figure under the diagrams. Effects (pings for pins, whooshes for cards, pen ticks) on their own
bus; `final-no-music.mp4` has effects only, for a trending song. Draft measured: about -12 LUFS,
true peak about -1.5 dBFS, 0 full-screen flashes.

In a cloud session Playwright is pre-installed; do not install it (delete `node_modules/playwright*` if npm pulls one in).

## How the clean style is drawn

Plain 2D canvas (no 3D): `src/map.js` projects longitude/latitude (longitude squashed by cos 27.5°),
draws the coast from Natural Earth, faint dashed state lines (approximate), a faint lat/lon grid and
city labels (busy south-east labels sit in a right-hand column with thin leader lines). `src/frame.js`
draws every element from the time alone. `src/icons.js` holds small line icons. Facts live in `src/facts.js`.

## Licences

- Australia outline: Natural Earth 1:10m (public domain), via `world-atlas` (ISC).
- Fonts: Inter and IBM Plex Mono (SIL Open Font License 1.1), copied into `assets/`.
- Everything else written for this project.
