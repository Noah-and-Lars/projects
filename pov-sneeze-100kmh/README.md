# POV: what if your sneeze was 100 km/h?

An 18 s vertical "what if" joke for Instagram (POV series): a quiet classroom, a tickle, and three
sneezes that start small and get stronger (25, 60, then 100 km/h) until they wreck the room. It is openly a what-if (the title says so); the real numbers come
at the end. Built from `pov-1-hour-sleep/` (hands, soft blocky look, subtitles, render and check tools) and
the sound tools of `pov-noise-downstairs/`. Sound effects only (no music: the song is added in Instagram).

| Time | What happens |
| --- | --- |
| 0-2 s | Title "WHAT IF YOUR SNEEZE WAS 100 KM/H?" over a quiet maths lesson, the teacher writing on the board |
| 2-5 s | "Oh no… not now…", "ah… ah… AHHH…": eyes squint, head tips back, the class turns round to look |
| 5.2 s | A small "achoo.": a little puff of air, the papers on your desk flutter up, the big hair in front gets ruffled. Speed sign: SNEEZE SPEED 25 KM/H. "…that was a small one." |
| 7.4-9.9 s | FOLLOW FOR MORE (top-left, 41-54% of the video) |
| 8-10 s | "ah… AH—" and AH-CHOOO! (x2, 60 KM/H): a bigger air ring, every paper in the room flies, the nearest books go, everyone's hair is blown flat |
| 11-13.6 s | "AH— no no no—", AH-CHOOOOOO!! (x3, 100 KM/H): the biggest blast, books everywhere, the door torn off into the corridor, the recoil rolls you and your chair to the back of the room into the beanbags; car alarms outside |
| 13.7-16 s | "…bless me?" The teacher walks down the aisle towards you |
| 16-18.2 s | The punchline: BREAKING NEWS: LOCAL STUDENT SNEEZES, SCHOOL EVACUATED. The teacher holds out tissues with shaking hands. A small line: "Real sneezes: about 15-60 km/h". Then "ah… ah…" again, the teacher throws up their hands, and it loops straight to frame 1 |

Ends about 2 s after the punchline (posted reels lost nearly all viewers during long end cards); the question
"What would you blow away first? 👇" goes in the caption and the pinned comment.

Rules kept: no face for you (POV), plain blocky faces for everyone else, no snot (the blast is white air), no
injuries, no words in the right 12% or bottom 18%, no full-screen flashes, no brands.

How it works: `src/timeline.js` (all times), `src/room.js` (classroom, people, effects), `src/people.js` (blocky
people and poses), `src/shots.js` (your head, hands, eyelids), `src/stage.js` (flying papers/books/door as
simple physics from each sneeze's arrival time, everyone's pose), `src/frame.js` (words), `tools/sound.js`.
Commands: `npm run stills`, `npm run final` (sound + video), `npm run check`.

The on-screen real-speed line "about 15-60 km/h" spans the two most solid measurements below (Tang 2013's
air puff, about 16 km/h; MythBusters, 56-63 km/h). The fastest parts of a sneeze may be quicker (Bourouiba:
up to about 10-30 m/s), so the card says "about".

## Facts about sneeze speed (checked, with sources)

Typical, rounded figures. Studies measure different things (the air puff, the fastest droplets, the
cloud), so the numbers differ a lot. Say "up to about" on screen.

| Claim | What is actually measured | Verdict |
| --- | --- | --- |
| "A sneeze is as fast as 100 km/h" | 100 km/h = about 28 m/s. Lydia Bourouiba (MIT) gives **peak exhalation speeds of about 10-30 m/s** (36-108 km/h) for violent exhalations such as sneezes (JAMA, 2020, as reported). | **Fair for the fastest part**, if phrased "up to about 100 km/h". Not true for the whole sneeze. |
| The main puff of air | Tang et al. 2013 (PLOS ONE, high-speed shadow imaging of real sneezes): the visible air jet's **top speed was about 4.5 m/s (about 16 km/h)** and it reached about 0.6 m. | The bulk of the air is much slower than 100 km/h. |
| TV test | MythBusters (2010) measured sneezes at about **35-39 mph (56-63 km/h)**. | In between. |
| "A sneeze goes 100 mph / 160 km/h" | Traces back to an indirect 1950s estimate by William Firth Wells, never measured directly (Tang 2013; Popular Science). Modern measurements are lower. A "103.6 mph" record circulates online but I found no solid primary source. | **Myth / unproven.** Don't use 160 km/h. |
| How far it goes | Bourouiba: a sneeze is a **turbulent cloud** of hot, moist air that carries droplets of all sizes; the cloud and its droplets can reach **7-8 m** (coughs about 5 m), depending on humidity and temperature. | True (lab imaging; distance depends on conditions). |
| How droplets form | Scharfman, Techet, Bush, Bourouiba 2016: the liquid leaves the mouth as sheets that blow into bags, then strings, then droplets, outside the body. | True. |
| How many droplets | Duguid 1946 counted about **1 million** particles in one sneeze (about 5,000 in a cough). The often-quoted "up to 40,000 droplets" comes from other sources; I did not trace it. | Use "up to about a million" (Duguid) or leave the number out. |

Suggested honest on-screen lines: "The fastest part of a sneeze can hit **up to about 100 km/h**",
"most of the air is much slower", "the cloud can travel **up to about 7-8 m**", "**up to a million**
tiny droplets".

### Sources
- Tang J.W. et al. 2013, "Airflow dynamics of human jets: sneezing and breathing - potential sources of infectious aerosols", PLOS ONE 8(4): e59970: https://pmc.ncbi.nlm.nih.gov/articles/PMC3613375
- Popular Science, "FYI: How forceful is a sneeze?": https://www.popsci.com/science/article/2013-08/fyi-how-forceful-sneeze/
- Bourouiba L. 2020, "Turbulent gas clouds and respiratory pathogen emissions", JAMA 323:1837-1838: https://pubmed.ncbi.nlm.nih.gov/32215590/ ; MIT summary: https://imes.mit.edu/news-events/potential-implications-reducing-transmission-covid-19 ; Physics World: https://physicsworld.com/a/protective-equipment-against-covid-19-needs-to-go-further-scientists-say/
- Bourouiba, Dehandschoewercker, Bush 2014 (gas cloud keeps droplets up), MIT News: https://news.mit.edu/2014/coughs-and-sneezes-float-farther-you-think
- Scharfman B.E. et al. 2016, "Visualization of sneeze ejecta", Experiments in Fluids 57:24: https://pmc.ncbi.nlm.nih.gov/articles/PMC7088075 ; MIT News: https://news.mit.edu/2016/sneezing-fluid-cascade-not-simple-spray-0210
- Duguid J.P. 1946, "The size and the duration of air-carriage of respiratory droplets and droplet-nuclei", J. Hygiene: https://www.cambridge.org/core/journals/epidemiology-and-infection/article/size-and-the-duration-of-aircarriage-of-respiratory-droplets-and-dropletnuclei/219325B967EEBDB76464532AB3357F6C ; BioNumbers: https://bionumbers.hms.harvard.edu/bionumber.aspx?id=108799
- MythBusters 2010 season list: https://en.wikipedia.org/wiki/MythBusters_(2010_season)

Not checked: the exact wording inside the JAMA paper (read through summaries), the "40,000 droplets" source.

## Notes from the first, dropped idea (driving while sneezing)
- The first brief was "you sneeze while driving at 100 km/h"; the person meant this what-if instead. That code was removed (it is in git history, commit 04ef1ee).
- Facts it used: 100 km/h = 27.8 m/s; a sneeze can shut the eyes for up to about 1 s (a reflex; how long varies);
  28 m / 4.5 m per car = about 6 car lengths (average new car in Europe is about 4.4 m: Inovev 2022 4.36 m,
  https://inovev.com/index.php/ja/market-analyses/category-blog/14964-2023-10-2). Distance claims online
  vary widely (e.g. https://www.directauto.com/learning-center/driving-laws-and-safety/sneezing-while-driving).
- (In that commit) two clocks: about 8 s of black screen stand for one real second; the loop
  is closed in real time, and traffic "wraps" only while the eyes are shut, so nothing pops on screen.
