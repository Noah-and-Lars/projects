# The farthest thing we've ever sent (Voyager 1)

A ~45-second vertical pixel-art explainer (1080x1920, 30 fps, loops), made entirely by code,
in the same style as the rest of the series. See `../EXPLAINER-VIDEOS.md` for the look and the workflow.

**Status: checkpoint 1 (model sheets).** Timing, words and music come at the draft stage.

## Story (approved plan)

| Time | What happens |
| --- | --- |
| 0-3 s | A tiny probe drifts alone in black space, a distance counter ticking up. Title lands in the first second. |
| 3-8 s | Flashback to 1977 in an old-film look: the launch. |
| 8-14 s | Fast montage swinging past the giant planets it visited (Jupiter, then Saturn), faster each time. |
| 14-20 s | 1 How far is it now? About 26 billion km; a message takes about a full day to reach us. |
| 20-27 s | 2 What's it carrying? The Golden Record opens: greetings in 55 languages, music, sounds of Earth. |
| 27-33 s | 3 What happens next? Its power fades; instruments switch off one by one; it falls silent. |
| 33-40 s | Slowest part: it drifts on; in about 40,000 years it passes another star. |
| 40-45 s | "Long after we're gone… it will still be out there, carrying our voices." Cut back to the start. |

## Facts used (rounded, checked 13 December 2026: RE-CHECK ON POSTING DAY, the distance grows every day)

| Claim | Value used | Source |
| --- | --- | --- |
| Launch | 5 September 1977, Cape Canaveral | NASA Voyager fact sheet |
| Planets flown past | Jupiter (5 March 1979) and Saturn (12 November 1980) only. Voyager 2 visited Uranus and Neptune, not Voyager 1 | NASA fact sheet / NSSDCA |
| Distance now | About 26 billion km. It reached one light-day (about 25.9 billion km) on 18 November 2026 | NASA news release, Nov 2026 |
| Signal time | About one day one way (so "almost a full day" is now "a full day") | NASA "What is a light-day" |
| Speed | About 17 km/s (about 61,000 km/h) | NASA Solar System pages (3.5 AU a year) |
| Golden Record | Gold-plated copper, 30 cm; greetings in 55 languages; about 90 minutes of music; sounds of Earth (wind, rain, surf, birds, footsteps, a heartbeat, laughter); 116 pictures | NASA Golden Record pages |
| Power | Its plutonium power units lose about 4 watts a year; 2 of its 10 instruments are still on (magnetometer, plasma waves) after the April 2026 switch-off | NASA / JPL, April 2026 |
| The end | No firm date. NASA expects science to continue at least into 2027; the team has said "into the early 2030s" may be possible. On screen: "sometime in the 2030s" (an estimate) | JPL, NASA Voyager blog, news Oct 2026 |
| Next star | In about 40,000 years it passes within about 1.6 light-years of the red dwarf Gliese 445 | NASA/JPL PIA17461; Bailer-Jones & Farnocchia 2019 (Gaia) |

Sources:
- https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/
- https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/
- https://science.nasa.gov/mission/voyager/fact-sheet
- https://nssdc.gsfc.nasa.gov/planetary/voyager.html
- https://science.nasa.gov/mission/voyager/golden-record-contents/sounds/
- https://www.jpl.nasa.gov/news/nasa-turns-off-two-voyager-science-instruments-to-extend-mission/
- https://www.jpl.nasa.gov/images/pia17461-heading-toward-gliese-445/
- https://arxiv.org/abs/1912.03503

The name "Voyager 1" is shown on screen (the person chose this). No agency logos or flags.
The rocket is a generic model of its type, unnamed.

## Models (src/)

| File | What |
| --- | --- |
| `probe.js` | Voyager 1: ten-sided bus with louvers and blankets, 3.7 m dish with subreflector, science boom and scan platform (two cameras, infrared drum, UV and light sensors), three finned RTGs, 13 m magnetometer mast, two 10 m whip antennas, the record on bay 3 |
| `record.js` | The Golden Record at 10x size: mount, stylus case, grooved gold disc, engraved cover on a hinge |
| `launch.js` | 1977 pad: core + two striped solid boosters + wide nose shroud, lattice tower, platform, flames, rolling smoke, sky and coast |
| `planets.js` | Jupiter (bands, Great Red Spot, Io, Europa), Saturn (bands, rings with Cassini Division and Encke Gap, ring shadows both ways, Titan) |
| `space.js` | Near-black sky with a faint Milky Way, 12,000 real star points, the far Sun, the red dwarf Gliese 445 |
| `pixelpass.js` | Outlines and glow (as before) plus the 1977 old-film look: warm, faded, grain, vignette, scratches |

## Set-up

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p   # cloud session; on a Mac follow the series notes
node tools/render.js sheets                                      # -> out/sheets/*.png
```
