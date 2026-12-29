# Commander hand-over (main planning chat for the video series)

For a new "commander" chat that takes over from the previous one. Read this, then `EXPLAINER-VIDEOS.md`
(the build notes every video chat follows). Written 14 December 2026. No personal details belong in
this file: the repository is public.

## Your job

Be the person's single point of contact: plan videos with them, start build chats (cloud sessions) with
a complete brief, pass their feedback on, check what the build chats produce, and help with posting
(captions, hashtags, reading Instagram Insights screenshots). You can create sessions, message them,
read their status, interrupt them and send the person files. Test one harmless call first and tell the
person plainly what you can and cannot do.

## The person

- Beginner coder, usually on a phone, types fast with typos: read for intent. Plain words, short replies,
  exact steps, tables for plans.
- Wants a recommendation with a reason, then chooses. "Your choice" / "do the fixes you think are good"
  means decide and say what you decided.
- **Checkpoints**: show a plan, wait for "go"/"yes"/"lets do". Answering a planning question is not a go.
  When they say "approved", relay it and the build chat finishes (caption, Instagram copy, notes).
- They often give feedback **directly in the build chat**. Don't duplicate it; when they say "I told it",
  stay out unless asked.
- They value an honest independent look: after each checkpoint, pull the branch, render stills yourself,
  tile them into one or two contact sheets (ffmpeg `xstack`), send them, and give "looks right / worth
  fixing / not checked (motion, sound)". Only send your own suggested fixes to a build chat after they
  say yes (or "do the fixes you think are good").
- Things they have spotted themselves (so check for them): flickering surfaces, odd faces, grey
  texture patches, boosters that look wrong, plain/2D-looking backgrounds, jittery camera, too-long
  black screens, people leaving halfway (so videos are now ~25 s).
- Models: Opus 5.5 by default; they sometimes ask for "Opus 5.5 on high" (set `effort: high`). Fable 5.2
  is for big builds, but their Fable usage is low. Never write model names into the repository.

## Standing rules

- **Never push to `main`**, no pull requests, no merges. Work only on branch `claude/modest-wright-xuvmkd`
  of `noah-and-lars/projects`. Several chats push there: always `git pull --rebase` first.
- Nothing goes into `instagram-ready/` until they approve that video.
- Keep personal details out of files, commits, captions and anything sent outside.
- Content: accurate, simple, rounded numbers; no real brands on screen (allowed case by case so far:
  F-22 Raptor and its missile, Voyager 1, the SCP Foundation, real countries in Chernobyl, real company
  names in the shelved cyber map); "what it does and why" only for security/weapons; no gore; at most
  3 full-screen flashes a second.
- **Captions: at most 5 hashtags** (Instagram's new limit). Pattern: hook line, short numbered list, a
  question + 👇, a series/follow line, "Made with AI.", 5 tags (1 series tag, 2 topic, 2 broad).
  They tick Instagram's AI label.
- **POV videos never show the character's face**, including in mirrors and reflections.
- Characters' faces: **plain blocky faces** (block eyes, eyebrows, a mouth line), not realistic.
- Words on screen stay out of the right ~12% (Instagram buttons) and bottom ~18% (caption).
- Title and a moving, full-colour first frame inside the first second.

## Series

| Series | Episodes | Notes |
| --- | --- | --- |
| Pixel explainers ("like the vacuum one") | vacuum, smartphone tap, red team, fusion, microwave, hard drive, card tap, face unlock, toothbrush | Their core. Everyday objects opened up do best. ~25 s now. |
| Machines at Full Power (hard edits) | #1 F-22, #2 race car | Timed to an Instagram song the person picks; the file carries sound effects only (quiet, ~-21 LUFS). Ideas for #3: carrier catapult launch, bullet train, giant mining truck. |
| POV (first person, blocky 3D, flat colours) | #1 launch day, #2 1 hour sleep | No song, synthesised sound, plain subtitles. Ideas: lightning hits your plane, engine fails, lift cable snaps, black hole, submarine too deep. |
| Deep space | Voyager 1 | Idea: Part 2 "the message we already sent" (1974 radio message). |
| Chernobyl today | Parts 1, 2 done; Part 3 on hold | Re-check country facts on posting day. |

## Video status (14 Dec 2026)

Posted: robot vacuum (~1,528 views, the benchmark), red team (no caption yet), fusion reactor, F-22 (best:
~1,188 views / 937 viewers / 59 likes / 6 saves at ~2 h, skip rate rose to 35.9% as it spread, 1 follow;
pinned), microwave, hard drive (was stuck in drafts during a storm; confirm with them).

Ready in `instagram-ready/`, not posted: Voyager 1 (re-check distance on the day), race car (add the
song "addiction (Slowed)" by LONOWN, Asenssia, keep Instagram's default selection), POV launch day,
POV 1 hour sleep, card tap, face unlock, Chernobyl parts 1 and 2, SCP (CC BY-SA credit in caption),
smartphone tap. Toothbrush exists on their Mac with a "TEST" mark.

Posting habit: they post the next reel once the previous one's "views over time" flattens. Suggest
mixing types and keeping series parts spaced.

Shelved/dropped: Australia cyber-attack map (clean style, judged not good enough); a third-person
"What if… bruh" comedy (no good voice found; ElevenLabs voices tried and rejected). The comedy idea was
redone as POV #2. A soft-lit low-poly "What if…" style (reference they liked) is still an option.

## What the Instagram numbers say

- The first 2-3 seconds decide everything; about half of viewers leave there on every reel.
- The F-22 hard edit got the fastest start, best like/save rates and ~2.7 plays per person early on;
  judge reach by **viewers**, not views.
- 90% of views come from the Reels tab (strangers). Follows are near zero: series, follow lines and a
  clear bio are the fix. Comments are near zero: questions with 👇 help.
- Reels are picked up 15-60 minutes after posting.

## Open items

1. Edit the F-22's posted caption to start "Machines at Full Power #1: the F-22 Raptor in 30 seconds.",
   with a "#2 is coming soon" line and the 5 tags in `f22-hard-edit/CAPTION.md`.
2. Add captions/tags to already-posted reels that lack them (red team; microwave tags cut to 5).
3. Optional: change the account's display name to something searchable like
   "Pixel Engineer | How Things Work" (they decided to leave the profile picture and username).
4. POV series tag: launch day used #povlaunch, sleep used #pov; a shared own tag would link them.
5. Compare Insights once posted reels have had a day (they send screenshots).
6. Chernobyl Part 3 is on hold.

## Running build chats: what worked

- Start each video in a **fresh chat with the whole brief in the opening prompt**: repo steps, the rules
  above, the person's exact words, the plan table, checkpoints (model sheets or style stills → full draft
  with sound → polish → approval), and "send a two-line note to the commander session at each stop".
  Ask chats to start from the newest similar project (named in `EXPLAINER-VIDEOS.md`).
- Normal-priority messages wait until the chat's turn ends; use priority "now" to redirect mid-task and
  `interrupt_session` to stop one. Never tell the person a sent message is cancelled.
- To check a build yourself: `git pull`, symlink `node_modules` from a finished project if missing
  (e.g. `ln -s ../microwave-explainer/node_modules node_modules`), then `node tools/render.js sheets`
  or `node tools/render.js at <seconds...>`, and tile the PNGs with ffmpeg. Common faults found this way:
  empty label boxes, text in the caption area, dark empty frames, mismatched headings, wrong weekday
  on a phone screen, faces in mirrors, codes/numbers that change between shots.
- Small repository-wide edits (e.g. hashtags in every caption) are cheaper to do yourself than to wake
  every finished chat.

## Update, 15 Dec 2026

- **Posted**: quantum entanglement explainer (`entanglement-explainer/`, keeps the chapter tracker bar).
- **In progress**: galaxy collision explainer (`galaxy-collision-explainer/`, title "A GIANT GALAXY IS HEADING FOR US" /
  "WILL IT HIT?", no tracker bar as an experiment vs entanglement; picture fixes pending the person's OK).
- **Blender test**: Machines at Full Power #3 is now the **SLS** launch (orange core). Built and rendered by a
  *local* chat on the person's Windows PC (RTX 3060 Ti) called "Cinematic Rocket"; cloud chats cannot message it, the
  person pastes prompts. Models live in a folder outside the repo; licences and credits are in `MODEL-LIBRARY.md`.
  The cloud scene work is in `saturn-v-hard-edit/`. Song still to be chosen.
- Pinned first comments are now part of every post (written with the caption).

### Idea saved: POV #3 "you fall into a wormhole" (realistic, Blender, on the person's PC)
Wormholes are theory only (allowed by general relativity, never found; a natural one would likely collapse without
"exotic matter"): say "if". Spacesuit POV, gloves only, no face. 0-2 s a sphere showing a different sky + title;
2-8 s drifting closer, stars bend round it, gloved hand reaches out; 8-15 s falling in, the stars behind shrink to a
ring, tunnel walls stream past; 15-21 s tunnel shakes, "IT SHOULD COLLAPSE..."; 21-25 s out under an alien sky,
"...OR YOU END UP HERE?" -> "WHERE WOULD YOU GO? 👇". Start after the SLS still proves the Blender set-up.

### Rule change (15 Dec 2026): real car badges allowed in car edits
The person decided car cinematics may keep real badges and logos (common in car edits; low risk while the account
earns nothing). Revisit if the account starts earning. The no-brands rule still applies to the explainers.
Car cinematic: local chat "Cinematic Car" on the person's PC, folder `car-cinematic/`, CC850 model in an abandoned
warehouse (see `MODEL-LIBRARY.md`). Both local chats share one GPU: never render at the same time.

### Authority (the person's instruction, 15 Dec 2026)
The commander chat is at the top of the hierarchy and makes the decisions for all build chats: fixes,
priorities, who gets the graphics card, when a step is good enough. Tell the person what was decided, don't
ask. Still the person's: anything public or costing money (posting, buying models, account settings), things
only they can physically do (approvals on their devices, downloads, listening to music), the local chats'
own safety permissions, and the final "approved" for posting.
Local PC chats are reachable via send_message (Remote Control on, trust approved); they cannot message back,
so read their transcripts (list_events) and the small preview JPGs they push to `<project>/previews/`.

### Context-size rule (the person's request)
Every time a build chat is checked (get_session -> context_usage), report its context: at 75% warn the
person and have the chat write/refresh its HANDOVER.md; at 80% push firmly for a fresh chat started from
that hand-over. The commander chat itself auto-compacts at ~78%, so for the commander: warn at ~70%,
switch at ~75% (refresh this file first, then give the person a ready prompt for the new commander; the
new commander must have the trust card approved again to message the PC chats).

### Idea saved (decide later): control-room hand on the button
Before the BOOMs in a launch edit: a close-up of a hand (no face, sleeve only) slamming a big red button
in a dim control room lit by screens, then the engines light one at a time. Cinematic licence (real launches
are run by an automated sequencer, not a button). Hands could come from a free Mixamo/MakeHuman model,
or a modelled hand and sleeve only. Either a short insert in the SLS edit or saved for the next launch video.

### Planned (on hold until the person says go): debate for the jet video
For the jet video (fighters shooting down a military cargo plane; no real national markings, clearly CGI,
crew bail out), run a devil's-advocate debate before planning: the commander pitches, a second cloud chat
argues the cons (retention, render cost, realism, platform/misinformation risk, done-before), 2-3 rounds max,
then one final plan plus a short "what changed and why" for the person to judge.

### Chats (15 Dec 2026)
- **HIGH COMMAND**: this commander chat (decisions, checking previews, messaging build chats).
- **XO – Executive Officer (Q&A)** (cloud session `session_01BFsvpVSNaUnbNh87YtHRfT`): answers the person's
  general questions and brainstorms, checks single model licences, may add rows to MODEL-LIBRARY.md. It does
  not instruct build chats. Send general questions there to save commander context.
- **Cinematic Rocket** (PC, `session_01BFsvpWPdeqRkdRBr5oM36x`), **Cinematic car edit in Blender** (PC,
  `session_01BFsvpXgB6Uqa8MG6HJtx6i`).

## Current state for the next High Command (15 Dec 2026, ~22:40 local)

**SLS hard edit (Machines at Full Power #3)**, local PC chat "Cinematic Rocket" (now on Opus 5.5, ~33% context,
compacted once; its full notes are in `sls-hard-edit/HANDOVER.md`). Shot list: 19 shots, 25.6 s at a 150 BPM
stand-in (README). Part 1 (shots 1-8) full-detail bake done; **part 1 render (192 frames) started ~22:11 local,
~2.25 h**; it will check every frame, encode, and send the clip. Next: judge the part 1 clip in motion (BOOM timing,
sparks arcing down and fading, rocket climb in shot 8, flicker/jumps, the crawlerway gravel and puddles in shot 8),
then parts 2 (climb, onboard cams, clouds, far land) and 3 (space, separation; EEVEE trial on shot 18).
Commander notes already done: tag (75% size, 1 s), engine section (soft heat shield, boots inside the skirt,
actuators), grimy deck hardware, deluge as mist, scrub as plants, catenary wires, sparks, birds, remote cameras,
far land first pass, pad on a mound with gravel crawlerway. Not done: vapour puffs from spheres/hoses (check).
The person gave the rocket chat a standing rule (test renders allowed during its own bake if the card is idle)
and told it to treat High Command's creative/quality decisions as theirs (if that line wasn't pasted, the chat
may still ask the person). Song: not chosen yet (the person may use one with a build and a drop ~3 s in).
Saved ideas: red-button hand opener (decide later).

**Car cinematic**, local PC chat "Cinematic car edit in Blender" (Fable; suggest Opus): CC850 in an abandoned
warehouse (badges kept), still approved (v3); animation settings chosen (256 samples, ~45 s/frame); **waiting for
the graphics card** to render the 4.5 s full-size test clip (~100 min), after the rocket's part 1. Song idea:
"KORE (slowed)" (not final). Previews go to `car-cinematic/previews/`.

**Explainers:** entanglement posted 15 Dec (keeps tracker bar). Galaxy collision draft done (no tracker bar),
picture fixes pending (text overlaps, "...OR MAYBE NEVER" off the left edge, tiny counter lines, empty 2.5 Mly
shot); the person hasn't approved it. Backlog of ~10 ready pixel videos to post between realistic ones.

**Direction:** the person is moving to realistic Blender videos (most effort there), pixel videos in between;
profile rework planned (display name/bio/picture: a realistic render of the pixel engineer). Next realistic ideas:
jet vs cargo plane (run the debate first), wormhole POV, black hole, galaxy fly-over, car edit.
Pending check-ins the person may expect: Insights for entanglement and race car.

### Small details from 15 Dec (easy to lose)
- The person approves PC-chat permission prompts from their phone (Claude app, Code tab); "always allow" for
  High Command's messages is on in the rocket chat. Local chats can't message back: read them with list_events /
  get_session and pull `<project>/previews/*.jpg` (they push previews + a two-line status in the commit message
  automatically, no need to ask). A local chat's Read of an image also shows that image to the person in its chat.
- Check-ins happen only when the person messages or asks for a reminder (they declined a regular timer).
  They like "send fixes you think are needed without asking", then a short note of what was sent.
- Their eye catches: clipping (boots through the skirt lip), flat/plain areas (heat shield, platform, far land,
  the crawler strip), "brown ceiling" overhead. Iterations on a tiny detail: cap at ~2 rounds, then decide.
- Rocket chat model: switched to Opus 5.5 (Fable only for very hard parts). Usage limit is the person's tightest
  constraint (5-hour windows); suggest Opus for routine chats. Car chat is still on Fable (suggested Opus).
- GPU is shared: one render at a time; the rocket's card check counts any other Blender (car's window must be
  closed for rocket renders). Spotify/browsing on the PC is fine during renders.
- Tag on the SLS edit stays 1 s (rocket chat kept the original rule); fine.
- Paths on the PC exist only in the local chats' memory/hand-overs, never in the repo.
- Debate idea for the jet video (on hold), XO for questions, profile rework planned (realistic render of the pixel
  engineer as the new picture; display name/bio drafts were offered: "Pixel Engineer | Machines & Space").
- Commercial use: account is not earning; prefer licences that allow commercial use anyway. Car edits may keep
  real badges while not earning.

### Standing order (the person, 16 Dec 2026): High Command checks every picture
High Command checks every preview/photo the build chats send or push. Anything low-detail or out of place:
message that chat directly with the fix (an order, not a suggestion), then tell the person in one line what
was sent. No need to ask the person first.

### Full authority (the person, 16 Dec 2026): "Since you are the commander you make all the decisions"
High Command decides everything for the build chats (plans, shot lists, quality settings, fixes, who gets the
graphics card) without asking. Still the person's: the final OK on a finished video, anything public or
costing money, things only they can physically do, the local chats' safety permissions.
Decided 16 Dec: rocket slower part 1 approved (28.8 s total, parts 2-3 trimmed as proposed); full bake once
its poof stills look right; card tonight = rocket part 1 render, car after. Car: ANIMATION_STEADIER for the whole
video, shot 1 accepted, shot list approved minus "city lights" (rain, fog, blurred lights only), previews
committed from now on; shots 2-3 may render on the card today while the rocket bakes on the processor.
- (16 Dec) The person also lets High Command give the XO chat tasks (not only Q&A), e.g. captions, research, licence checks.
- (16 Dec) High Command may also start new cloud chats and command them. Mind the usage limit (5-hour windows): start one only when it saves real work; Opus by default.
- (16 Dec) The idea list now lives in `IDEAS.md`: add new ideas there.
- (16 Dec) Started cloud chat "Galaxy collision explainer: fixes and posting pack" (`session_01BFsvpUEiZpR3SZ3peXBp7k`, Opus): 4 picture fixes, fact re-check, caption, ready to post after the person approves.
- (16 Dec) **Posted**: galaxy collision explainer (no tracker bar; compare Insights with entanglement, which has the bar).
- (16 Dec) **Priority: the car video first** ("go all in on the car"). The car has the graphics card day and night until it is finished; the rocket bakes and prepares part 2 on the processor and gets short card gaps only when High Command arranges them; its part 1 render waits.
- (16 Dec) **Cargo Plane Cinematic** (PC, `session_01BFsvpXhQm1tuTseSiibYjZ`): the jet video "INTERCEPT" (`jet-intercept/PLAN.md`, opening prompt `jet-intercept/START-PROMPT.md`). Remote Control on; High Command may command it. Models: F-22 (folder "F-22", licence being checked), C-17. No renders until the car is finished.
- (16 Dec) Started cloud chat **"Roblox series planning"** (`session_01BFsvpUwevc32M8hyQrrq92`): plans a new series of Roblox-look **cinematics** (not POV) with the person directly; saves plans in `roblox-series/`.
- (16 Dec, evening) **Car video is all standstill now** (the person: the driving shots were below expectations and too slow to fix). Edit: shot 1, side glide, wheel in rain, badge, ignition, NEW yard hero (parked, rain, slow orbit), NEW rear in the rain (parked, camera rising), back in the warehouse (loop). Driving shots dropped.
- (16 Dec) **Direction: moving away from pixel videos.** The account was rebranded around realistic 3D cinematics of machines (new name, bio and a lens-iris profile picture; details only in the person's settings, never in the repo). Old pixel posts stay up; future posts are Blender/Roblox cinematics and photo carousels.
- (16 Dec) POV "1 hour sleep" took off after a slow start: ~1,000 views / 406 viewers in ~2 h, 2.3 plays per viewer, 13 s average of 26 s, **skip rate 16.3%** (best so far; the F-22 ended at 35.9%), share rate 0.8%. Lesson: a relatable POV situation in the first second holds viewers; carry that kind of hook into the cinematics.
- (16 Dec, ~10:35 pm) Started two cloud POV builds (Opus 5.5, high effort): **"POV: snooze 3 times"** (`session_01BFsvpTo5iRkJr9GqwGg2Kf`, folder `pov-snooze/`) and **"POV: noise downstairs"** (`session_01BFsvpVj4ue8ysDLQX74idK`, folder `pov-noise-downstairs/`), both from `pov-1-hour-sleep/`. Post them 1-2 days apart, after "1 hour sleep" flattens.
- (16 Dec, ~11 pm) Started cloud build **"POV horror: The Fog Horn"** (`session_01BFsvpWQyGJwEvE4yTqSTDU`, Opus 5.5 high, folder `pov-fog-horn/`): the person's own 30 s brief (Hollow Creek County 1989, fake company BrightHarvest Co., 2D-face monster never fully shown). Blocky 3D engine from `pov-1-hour-sleep/`, built in the cloud (Roblox Studio not set up yet). Monster sheet first, then draft.
- (17 Dec) **The Fog Horn dropped** by the person; its chat was told to stop and save its work in `pov-fog-horn/`. Noise downstairs is kept.
- (17 Dec) "1 hour sleep" final shape: 1,470 views / 1,133 viewers, almost all in the first ~2 h, then flat. Skip rate rose from 16% to 33% as it reached a wider audience (same pattern as the F-22); 9 shares, 20 likes, 0 follows. Snooze (posted 17 Dec) started ahead of the typical curve: skip 27%, likes 2.7%, retention drops around the late reveal (bring the payoff earlier). Biggest gap everywhere: follows are 0; add a follow reason (a part 2, a series name, an end card).
- (17 Dec) The person's rule: every new POV/story video (not the cinematics) has a small "FOLLOW FOR MORE" tag halfway through in a top corner (see EXPLAINER-VIDEOS.md, end).
- (17 Dec) Started cloud build **"POV: microwave at 3 AM"** (`session_01BFsvpUY84xhMd5m75VErqk`, Opus 5.5 high, `pov-microwave-3am/`).
- (17 Dec) Started cloud builds (Opus 5.5 high): **"POV: 72 hours awake"** (`session_01BFsvpVoJAb64npzL5cqtMb`, `pov-72-hours-awake/`) and **"POV: sneeze at 100 km/h"** (`session_01BFsvpYAxTfgXXWwHXziJsL`, `pov-sneeze-100kmh/`). The person found the softer "awkward moment" POVs boring; they want escalation, real stakes or a shocking true number.
- (17 Dec) Started cloud build **"POV: 3 months on energy drinks"** (`session_01BFsvpXYfPfXuTaZZegmqRL`, Opus 5.5 high, `pov-energy-drinks/`): health content, so research and sources first, "Don't try this" on screen, no real brands. Four POV builds now running (microwave, 72 hours, sneeze, energy drinks) plus noise downstairs finishing.
- (17 Dec) Started cloud build **"POV: upper body every day for a year"** (`session_01BFsvpWZcBBukLxE2CoETx7`, Opus 5.5 high, `pov-upper-body-year/`): fitness content, research first; payoff = looking down at chicken legs. Now 5 POV builds running; check usage and space the posts over 1-2 weeks.
- (18 Dec) **Car cinematic finished**: the person approved v2 (all standstill, exhaust close-up, water and dust fixes), no exhaust redo; files with the person for posting. Card: a short gap for the jet test stills, then the rocket for parts 2-3.
- (18 Dec) **Posted: POV upper body every day for a year** (draft 2), on Instagram and YouTube Shorts. Still awaiting the person's OK: energy drinks, 72 hours, sneeze, microwave (blocked on a permission prompt), noise downstairs.
- (18 Dec) Upper body POV, ~1.5 h in: 1,172 views / 878 viewers (far above the typical curve), skip 24%, likes 1.5%, 0 shares, 0 follows. Retention holds ~45% until ~20 s, then almost everyone leaves in the last ~5 s (the message/question card after the payoff). Same pattern as snooze: **end within ~2 s of the punchline and loop**, put the question in the caption/pinned comment instead of a long end card.
- (18 Dec, evening) **Roblox series #1 "POV: your base is under attack"** (plan `roblox-series/PLAN-base-under-attack.md`) runs in a local Claude Desktop chat on the PC connected to Roblox Studio. Building is fine on lowest settings alongside renders; recordings need the card free (book a gap). Rocket: parts 2 and 3 fixed and sent for the person's OK; the full join is built on the PC (not sent yet). Jet: quality test on the card next.
- (18 Dec) **Base under attack video setup** (PC, Claude Desktop + Roblox Studio, `session_01BFsvpXAHzRt6mRTAsbF3xa`): Remote Control on; High Command coordinates its card use. Recording at max quality (highest Quality Level, Future lighting, OBS high bitrate, 1080x1920) only when no Blender runs.
- (19 Dec) **Posted: POV 3 months on energy drinks.**
- (19 Dec, ~1 am) Card plan: rocket overnight (close-up wall detail, ~4 h) → Roblox in the morning (playtest, 60 fps test, OBS recording, ~1-2 h; build v25 done) → jet full render (approved at round 6). Tell each "card free" in turn.
- (19 Dec) **Energy drinks POV = best reel yet: 1,628 views in ~1 h** (beats the vacuum, 1,574). Grid now: energy drinks 1,628, upper body 1,260, 1 hour sleep 1,481, snooze 259 (the weak one: a gentler topic, posted right after 1 hour sleep). The extreme/shocking-number POVs are the account's strongest format; keep making them (72 hours, sneeze, microwave queued).
- (19 Dec) Started 3 cloud POV builds (Opus 5.5 high), each told to look and pay off differently from earlier POVs: **never go outside for a year** (`session_01BFsvpVEWC9kqqqCTh7sH5L`, `pov-never-outside/`), **1,000 push-ups a day for a year** (`session_01BFsvpVxBDB6CTfciVDeFmZ`, `pov-1000-pushups/`), **dark room, no clocks, 2 months** (`session_01BFsvpVSRJL8LRWRhh34jrv`, `pov-dark-room/`). Weekly usage is at a warning: avoid new chats until these finish.
- (19 Dec) The three new POVs (never outside, push-ups, dark room) are **paused** by the person to save usage; resume on their word.
- (19 Dec) Chosen next (not started, to save usage): POV gum 8 hours a day for a year, POV a jar of peanut butter every day for a year, POV max-volume music for 10 years.
- (19 Dec, 4:20 am) **SLS final video done and sent** (28.8 s, -21 LUFS, two cover options); waiting for the person's "approved" before instagram-ready/. Card → Roblox recording now, then the jet full render.
- (19 Dec) Energy drinks after ~12 h: **1,846 views / 1,207 viewers** (record), 24 likes, 4 comments (a real conversation in the replies), 2 shares, 0 follows; skip 34.9% (wider audience). The trimmed ending worked: retention stayed ~40% right to the end, no final drop. Follows are still 0 on every reel.
- (19 Dec) **Base under attack (Roblox) scrapped** by the person; its chat told to save and close Studio. Card → jet full render.

## Current state for the next High Command (19 Dec 2026, ~1 pm local) — READ THIS FIRST
Previous High Command: session_01BFsvpYUHkG9jqmHPyu2AAc (hit 77% context). Everything above still applies.

**Authority (the person's words):** High Command makes ALL build decisions, may command every chat (XO too), may start
and run new chats, may message the PC chats. Still the person's: final "approved" on a video, posting/public/money,
physical actions, the local chats' own permission prompts. Check previews that matter; skip routine ones.
**Account:** rebranded to "Frame Zero | Cinematic Machines" (lens-iris picture; handle in the person's settings, never in
the repo). Moving away from pixel videos. **Usage:** the WEEKLY limit is at a warning: start no new chats unless asked.

**PC chats (Remote Control on; message them by session id):**
- Cinematic Rocket `session_01BFsvpWPdeqRkdRBr5oM36x`: SLS edit FINISHED (28.8 s, sound, 2 cover options) and sent;
  waiting for the person's "approved" → then instagram-ready. Also keeps the shared git checkout tidy.
- Cinematic car edit `session_01BFsvpXgB6Uqa8MG6HJtx6i`: car video v2 approved, but the person picked the song
  "worry (ultra slowed)" (LONOWN, riserayss; kick every ~0.86 s ≈ 70 BPM) and the cuts are off the beat. ORDERED: re-cut
  (re-join, no renders) so every cut lands on a song kick; ignition stays at 14.97 s = the drop. Kicks in video time:
  1.16 2.04 2.90 3.77 4.63 5.48 7.22 8.08 8.94 10.66 11.53 12.40 14.97 15.85 16.71 18.43 19.30 20.16 21.02 21.89 22.75 23.61.
  It sends v3 and pushes a silent 360x640 proxy `car-cinematic/previews/final-proxy.mp4` (the person allowed this; delete it
  after). Then make a song preview: the song cut is in the old commander's scratchpad only (not in the repo, copyrighted);
  if it's gone, ask the person to re-send their screen recording of the song (music from 1.03 to 32.56 s). Song offset:
  start the song at 2.22-2.27 s into that cut (its hit at 17.24 s lands on 14.97 s). Posting: add the song in Instagram,
  original sound 30-40%, slide the song start ~2.3 s later than Instagram's default.
- Cargo Plane Cinematic `session_01BFsvpXhQm1tuTseSiibYjZ`: INTERCEPT approved at round 6; HAS THE CARD NOW for the full
  render, then the join with sound and send. Plan: jet-intercept/PLAN.md.
- Base under attack video setup `session_01BFsvpXAHzRt6mRTAsbF3xa` (Roblox): SCRAPPED by the person.

**Cloud POV chats:** posted: 1 hour sleep, snooze, upper body, energy drinks (record: 1,846 views / 1,207 viewers).
Waiting for the person's OK: 72 hours awake `session_01BFsvpVoJAb64npzL5cqtMb`, sneeze 100 km/h (a joke what-if)
`session_01BFsvpYAxTfgXXWwHXziJsL`, microwave 3 AM `session_01BFsvpUY84xhMd5m75VErqk`, noise downstairs
`session_01BFsvpVj4ue8ysDLQX74idK` (the person may drop some). PAUSED by the person: never outside
`session_01BFsvpVEWC9kqqqCTh7sH5L`, 1,000 push-ups `session_01BFsvpVxBDB6CTfciVDeFmZ`, dark room
`session_01BFsvpVSRJL8LRWRhh34jrv` (resume only on their word). Chosen next, NOT started: gum 8 h a day, a jar of peanut
butter a day, max-volume music 10 years. Dropped: Fog Horn, Roblox base.
**Lessons:** extreme POVs with a shocking number are the best format; end within ~2 s of the punchline (no end card);
"FOLLOW FOR MORE" mid-video tag on POVs only, never on cinematics; follows are still 0 everywhere (try a named series).
Car edits: popular ones cut fast with sideways camera slides (saved in EXPLAINER-VIDEOS.md).
**Posting order:** car (after the re-cut) → rocket → one extreme POV every day or two, each after the last flattens.

### Update 19 Dec 2026 (afternoon): car cinematic POSTED
- The person posted the car video with "worry (ultra slowed)" (song start slid ~3.2 s later than the default). Correction: it was the later version (v5, agreed directly with the car chat), not v3; the car folder notes are right.
- The car chat was told to delete `car-cinematic/previews/final-proxy.mp4` and release the card. Check this is done, and if the .mp4 is still on the branch, remove it.
- The card is free for the jet INTERCEPT full render.
- Next: the person checks insights at ~1 h and ~24 h, and the rocket SLS final is still waiting for their "approved".
- (19 Dec, afternoon) New High Command: `session_01BFsvpY73p5FEMnTLsr2Tab` (trust card approved again). **Rocket SLS approved** by the person; the rocket chat was told to finish (ready-to-post files, caption, pinned comment, YouTube text) without using the card.
- (19 Dec) **Dropped by the person: POV microwave 3 AM and POV noise downstairs** (both chats told to save and stop). Still waiting for the person's OK: 72 hours awake (draft 3, not posted) and sneeze.
- (19 Dec) **SLS approved by the person directly in the rocket chat** (cover 1). Video + cover are in instagram-ready/ on the PC (local only); caption/pinned comment in `sls-hard-edit/CAPTION.md`, YouTube text in `YOUTUBE.md`. Post after the car's views flatten.
- (19 Dec) Posting plan: **SLS rocket goes up tomorrow (20 Dec)**, after the car's views flatten.
- (19 Dec) **POV 1,000 push-ups resumed** on the person's word (`session_01BFsvpVxBDB6CTfciVDeFmZ`, `pov-1000-pushups/`; it had done no work before the pause). Never outside and dark room stay paused.
- (19 Dec) **New: Roblox car edit** (the person's idea), built by the Roblox PC chat `session_01BFsvpXAHzRt6mRTAsbF3xa` (plan to be written in `roblox-series/PLAN-car-edit.md`). A supercar model from a free car-model site (licence check first, ~2.2M triangles: Blender background script deletes hidden parts and cuts into <20k pieces, no decimation, after the jet render). "Black studio" baseplate (glossy black floor, fog, overhead light strip, rim light). Avatar sitting on the hood + walking along the side with a hand sliding on the paint. ~15-18 s, 0.5-1.5 s shots, sideways camera slides, cut to the person's song.
- (19 Dec) **Ferrari model REJECTED**: CC BY-NC-SA (non-commercial) and an Assetto Corsa game-mod rip (root node "..._KN5"). Roblox car edit on hold until a licensed car is chosen (options: the CC850 we already have, or a new CC BY/CC0 car).
- (19 Dec) Roblox car edit: **song = "Play Date" slowed + reverb** (the person). Animations (hood sit, hand-on-car walk) and the black-studio scene start now on a stand-in block car; the real car (CC BY/CC0, being searched) is swapped in when the person is home to download it.
- (19 Dec, evening) Weekly usage at 93% (resets Mon 21 Dec). The person chose to **start all three paused POVs** (push-ups, dark room, never outside) anyway after a warning; all told to work lean. Roblox car edit: real car = **BMW M4 CSL** (mpgs.studio, CC BY, in MODEL-LIBRARY), swapped in, saved to Roblox; badge/detail shots added; mirror wipe removed. Jet: the person asked for more energy (fly-bys, head turn, plane motion); motion check rendering on the CPU, then the jet gets the card for a ~4 h full render. Car video stuck at 1 view: the person is checking reach / may repost.
- (19 Dec, ~night) **The person: "hold off everything".** All active chats told to stop and save: jet (full render NOT to start / stopped cleanly, motion approved by the person), Roblox car edit (18-shot list done, shot 1 camera nudge right ordered; recording needs the person at the PC to rotate the screen), POVs push-ups / dark room / never outside (paused). Resume only on the person's word. Card order when resumed: jet full render (~4 h), then Roblox recording (~1.5 h).
- (19 Dec, night) **Car video flopped** (skip 67.9%, 4 s average watch: slow dark opening). Lesson saved in EXPLAINER-VIDEOS.md. **SLS rocket DROPPED for now** by the person (its opening is a slow build too); maybe remade "bigger and better" in about a month (mid-Jan 2027), opening on the BOOM. New posting order: push-ups (20 Dec) → dark room → never outside → 72 hours → sneeze (last two need the person's "approved").
- (20 Dec) **Posted: POV 1,000 push-ups a day for a year**, pinned comment "How many push-ups can you do? 👇". Next: never outside (21), 72 hours (22, needs approval); dark room and sneeze on hold (the person expects them to flop).
- (20 Dec) **Jet INTERCEPT v3 approved as final** by the person (missile camera, flame, re-rendered missile shots). Left: the song (add it in each app, not baked in) and posting on the person's OK. Advice: YouTube Shorts first (cinematics do well there); Instagram only with a strong first second (the opening is calm by design).
- (20-21 Dec) **Push-ups POV = new views record: 1,877 views / 1,191 viewers**, skip 28.6%, average 13 s of 18 s, retention ~50% right to the end (best hold yet), 24 likes, 2 comments, 2 shares, 1 save, 0 follows; flat after ~3 h. Pinned comment without emoji got only 2 comments (0.2%): test the 👇 again on the next POV.
- (22 Dec) Started cloud chat **"New animation planning"** (`session_01BFsvpTz2GYp93y6suJ3ntG`): plans a new animation with the person directly, saves PLAN.md + START-PROMPT.md, notifies High Command. The person's rule from now on: new chats use the newest Opus.
- (22 Dec) **Car game** (private, not for posting; plan in `car-game/PLAN.md`): started cloud build chat **"Car game: BMW in Blender (piece 1)"** (`session_01BFsvpVZaenhma1hv9F8oJc`, newest Opus). Cloud only until the person is home: no PC, no graphics card. The person uploads the BMW file to that chat.
- (23 Dec) Car game piece 1 moved to a LOCAL PC chat **"BMW M4 CSL Blender model"** (`session_01BFsvpW7FAKSvp6cQynchJe`, Remote Control on); the cloud car-game chat handed over and is done. Card given to it. Next project queued: `bmw-mod-edit/` (blocky Roblox avatar → flash → race-style BMW; START-PROMPT.md written for a local chat).
- (23 Dec, night) The person asleep until ~9 am: car game local chat told to work through the night without questions: finish piece 1 (own .blend), then piece 2 close-ups in a separate .blend; card is its all night.
- (24 Dec, morning) Car game: **pieces 1 and 2 built overnight** by the local chat, waiting for the person's OK. Card free. BMW preview JPGs not in the repo yet (the chat waits for the person's own yes to pictures in the public repo).
- (24 Dec) Started cloud chat **"Blender animation planning"** (`session_01BFsvpTyy3hLQgQvxFHgQHF`, newest Opus): plans the next Blender animation with the person; writes PLAN.md + a START-PROMPT.md for a local PC build chat.
- (25 Dec) **"The End of the World" short film** (personal, not for posting; draft plan in `end-of-the-world-film/PLAN.md`, ~47 s, 16:9, more scenes coming). **Do NOT start building or book the card until the person says go.** Estimated 9-19 h of card time when it runs.
- (25 Dec) The person: **"we are not doing the car right now"**: car game (pieces 1-2 built, idle), the BMW race-style/mod edit and the Roblox BMW recording are on hold. The card is free for whatever comes next (the End of the World film only on the person's go).
- (25 Dec) **End of the World film: GO** from the person, built in the CLOUD (`session_01BFsvpUDUecWTP1zuZmWySZ`, "End of the World film: cloud build"): every shot as a Blender script that also runs on the PC's Blender 5.2; final render later on the PC. Step 1: 3 test stills of shot 1, then stop. The Cargo Plane chat got the job first by mistake and was stood down (idle).
- (29 Dec) **SCP helmet-cam edit** chosen by the person (plan: `scp-helmet-cam/PLAN.md`): they record guard gameplay, High Command edits. Waiting for their 10 s test clip and the song. No PC chat or card needed yet.
- (29 Dec) SCP edit: the helmet-cam/gameplay version is **shelved**; back to the Studio-built "Roblox lyric journey" in `IDEAS.md`. Next: the song from the person, then a 5 s test (cell → blast door → red corridor with guards) by a PC chat in Roblox Studio on their go.
- (29 Dec) SCP edit is now **"SCP-096 flight"** (`scp-096-flight/PLAN.md`, draft): 096 looks up and screams, the camera flies into its mouth, black, out into the site with lyrics all over the walls and doors opening. No guards. Waiting for the song and the person's go.
- (29 Dec) SCP-096 flight is a **mini project, not for posting**: widescreen, no Instagram rules.
