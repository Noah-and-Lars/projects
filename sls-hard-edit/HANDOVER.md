# Hand-over: SLS hard edit (render chat)

For the next chat that takes over rendering on the person's Windows PC. Read `README.md` too: it
has the brief, the shot list, the credits and how the scene works. This file is the working state.

## Standing state (High Command's recap, 16 Dec, late afternoon)
- The person gave High Command full decision authority: its fixes are done, not asked about again.
  The person gives only the final OK on finished clips and on anything public.
- The car project has the graphics card until its video is finished. This project uses the card
  only in short gaps (the card check must pass: a car Blender open or a busy card means wait).
  **No part 1 render until High Command says the card is ours.**
- Part 1 = the slower version (4 poofs 2.8 s apart, BOOM at 12 s, 38 beats); the whole video is
  72 beats / 28.8 s, parts 2-3 trimmed as in `README.md`.
- **"The wait" is settled (17 Dec, 04:18): the hole view stays (`WAIT_VIEW = "hole"`), final.**
  The car's Blender closed at 04:12 and the stills rendered at about 25 s each. Looking down into the
  hole, the four plumes now read as separate columns with clear shock diamonds, not a flat glow, so
  High Command's fallback did not apply. Smoke made no difference (`wait-diag4` matches). The deck
  view's plumes came out as short stubs, weaker than the hole view. Sheet:
  `previews/part1-wait-hole-vs-deck.jpg` (hole 306/330/354, then deck 330). No more rounds on it.
- **Part 1 rendered: 04:19-12:15, 456 of 456 frames, 7 h 56 min (63 s a frame on average; poof 4
  98 s, the wait 82 s, deluge 42 s).** Frozen code copy, `C:\renders\sls-part1-v3\frames`. The frame
  check marked 9 jumps, all at the cuts (as expected); no smoke-only frames; the least detailed
  frame (132) is poof 2's smoke rolling over the engines, as meant.
- **The pit (17 Dec, the person: "inside the pit looks extremely plain").** New `blender/pit.py`,
  shown only in shots with `"pit": True` (the wait's hole view, frames 301-360), so no other frame
  changes. Ray tests from the wait's camera: the trench floor is out of sight; what shows is the
  deflector (30% of the picture), the deck strip in front of the hole (13%) and the walls (8%). Added:
  refractory wall panels (seams, chips, soot streaks, burn near the plumes, bolts with rust runs,
  thin water streams), steel deflector plates (rivet rows, scorched and heat-tinted, blistered paint,
  damp patches, small flickering hot spots under the plumes), deck puddles, a drain grate, a bolted
  lip and debris, flickering blue bounce lights, sparks, faint steam among the beams and a dark haze
  that thickens with depth. Six stills to get it right (`C:\renders\pit-after1..5`, then `pit-after`):
  a pale glossy deflector and a scattering haze washed out the plumes, and over-large hot spots read
  as clouds mirrored in the floor (found by hiding one piece at a time: `SLS_HIDE` now also works on
  the pit's pieces). Sheet: `previews/part1-wait-pit-before-after.jpg`.
- **Part 1 is finished (17 Dec, 16:07) and waits for the person's OK.** The wait's 60 frames were
  rendered again with the repo code and the pit (12:48-16:05 with a pause for the person, 92 s a
  frame; old ones kept in `C:\renders\sls-part1-v3\wait-before-pit`). Frame check over all 456: the
  only jumps are the 9 cuts, and the restart after the pause (316 to 317) is smooth. Master
  `C:\renders\sls-part1-v3.mp4` (near-lossless, 30 MB); the copy sent to the person is
  `sls-part1-v3-send.mp4` (`encode.py ... 30 HIGH`, 20 MB, to stay under the 30 MB send limit).
  Sheet: `previews/part1-final.jpg` (one frame every 12, i.e. every beat). Blender closed after; the
  car renders next.
- **18 Dec: the card is the rocket's** (the car video is finished; the jet chat's stills came first,
  11:43-11:46). High Command's order: part 2 test stills, then part 2; then part 3 the same way.
  The person's old note on the flat grey walls behind the engines in the poof close-ups waits for
  a later pass.
- **Part 2 test stills (11:49, half size, 7 s a frame)**: `previews/part2-test-stills.jpg` (480, 528,
  576, 624, 672, then 480 and 528 with the coarse cloud hidden). Shots 13-15 work. **Shots 11 and 12
  are plain haze: the coarse bake `climb100` is wrong**, not the cameras. Measured (`density_noise`
  over 0.05): 5 million m3 at story file 360, then 125 million m3 two seconds later with the top at
  508 m (the box is 520 m tall), half the box by 5 s after liftoff. The fine simulation's heat and
  buoyancy, on 6-12 m cells, shoot the hot gas up the whole box. Clearing round the camera only
  shows more glowing pink. `climb.py` now has `CLIMB_TUNE` (buoyancy `beta`, `heat`, `dens`) with a
  test override `SLS_CLIMBTUNE`; quick low-resolution test bakes are measuring settings, then
  `climb100` gets baked again. (Also: `SLS_HIDE` now also hides `ClimbSmoke`; `SLS_VIEW` tries
  clearing values for test stills.)
- **Part 3 test stills (12:00, half size, about 2 s a frame)**: `previews/part3-test-stills.jpg` (700,
  745, 760, 790, 816, 830, 860). Shots 16-17 work. Shot 18: the Earth is a flat blue-grey wedge and
  the limb a hard straight band (navy, then orange, then black). Shot 19 is nearly black (a small
  rocket at 830, a dot at 860). Both get fixed before part 3 renders.
- **Part 2's coarse cloud fixed (12:30)**: quick low-resolution test bakes (`SLS_CLIMBTUNE`) showed the
  cause is the curl force (`vorticity`): at 0.6, and even at 0.05, smoke was thrown 150-300 m up within
  a second of the boosters lighting; buoyancy, heat, smoke amount and jet speed changed nothing.
  `CLIMB_TUNE` now has `vort` 0. Re-baked as `climb100b` (11 min): 130 m tall and 5 million m3 at
  shot 11 (was 508 m and 244 million m3); it reaches the box top only 15 s after liftoff.
- **Part 2 stills with `climb100b` (12:56-13:00)**: `previews/part2-test-stills-fixed.jpg` (480, 528,
  600, 624, 672). Shots 11-12 now show the rocket and the launch cloud. Shot 14 had two more flaws:
  the trail read as a hard-sided slab (its profile was flat-topped and its path dead straight: now a
  soft bell profile with a billowing, uneven edge) and the cloud deck's edge showed as hard steps on
  the horizon (the 9 km box: now 40 km, fading out 12-20 km from the crossing). `SLS_HIDE` now also
  hides the trail. Part 2's full render started at 13:01 (`C:\renders\sls-part2\frames`).
- **Parts 2 and 3 rendered (18 Dec, 13:35-14:58)**: part 2 (240 frames) in 54 min, 13.4 s a frame
  (shot 11 29.6, 12 19.5, 13 3.7, 14 11.0, 15 2.5); part 3 (168 frames) in 26 min, 9.1 s a frame
  (16 17.1, 17 13.6, 18 4.4, 19 3.8). Frame check: jumps only at the cuts. Shot 19's last 24 frames
  showed the camera's own booster (BoosterR, 7 m away) as a dark flat slab swinging into the top of
  the frame; a shot can now list `"camhide"` objects the camera does not see (shadows stay), and
  shot 19 hides BoosterR; frames 841-864 re-rendered in 2 min (old ones set aside). The dark start
  of shot 19 is black space with the limb low in the frame, as in the before/after. Clips
  `OUT\sls-part2.mp4` (11 MB) and `OUT\sls-part3.mp4` (13 MB) sent to the person for the OK; sheets
  `previews/part2-final.jpg`, `previews/part3-final.jpg`.
- **High Command's review of parts 2 and 3 (18 Dec, 15:00-17:00)**: three fixes, before/after in
  `previews/part2-3-fixes-before-after.jpg`. (1) The black, jagged holes at the top of shot 11's
  cloud had two causes, both in all of part 2. (a) Blender clamps a volume sequence's frame to its
  length *before* adding the offset, so the offset loaded file "length + offset" for every story
  frame past the length (the cloud ran backwards); now the sequence's start is moved instead and a
  probe confirms the wanted file per frame. (b) With persistent data on, Cycles keeps drawing the
  first frame's cloud file when the sequence moves on: the full render showed frame 457's young,
  small cloud for the whole part, cut off with the dark ground round it, while single test stills
  (a fresh renderer each) looked right. `render()` now starts the renderer afresh on each frame
  whose cloud file changed (about 4 s more a frame in shots 11-13). Shot 11 also gets a softer
  clear-to-solid edge (`"view": {"solid": (0.0, 0.5)}`). (2) The bright line across the sky in
  shot 12 was the pad's lightning wire: now its own object `LightningWires`, hidden from that
  shot's camera with `"camhide"`. (3) Shot 19 ends on a soft blue-white glow at the core's engines
  (`core_star()`, `"star": True`) that grows in as the core shrinks to a speck, over the limb.
  Part 3 re-rendered for 817-864; part 2 re-rendered in full. With the real cloud drawn at last,
  shot 12's camera on the tower sat in the hot exhaust gas and the frame went all white for over a
  second (the view clearing removes smoke, not fire, unless `"fire"` is set): shot 12 now keeps a
  clear way to the rocket, fire included, and a clear bubble round the camera; shot 13 gets the
  soft cloud edge too (it showed hard cotton-ball lumps). Frames 505-600 re-rendered.
  Old frames set aside in `OUT\sls-part2-wrongcloud`, `-stalecloud`, `-whiteout`.
- **Flight flames, second pass (18 Dec, 20:10; the person: "the main flame does not blend with the
  second flame and the end of the flame glitches a tiny bit")**: (1) in flight the main booster
  flame kept a quarter of its brightness to its far end, so it ended as a white stick inside the
  tail; it now dims smoothly to nothing there while the tail comes up over the same 44 m. (2) The
  two tails were overlapping volume cones: where a ray grazed one cone's wall inside the other's
  glow a thin dark line showed for a frame (not the trail: hiding it changed nothing). Now one
  `PlumeTail` object holds both, each glowing round its own booster's axis (`"TailBX"`), with its
  wall well outside the glow. (3) The flicker of the flame and its tail ran in story time, up to
  19x faster than the video in shot 15, so the end jumped to a new shape every frame; in flight
  it now runs in video time (`"FlightW"`, the tail's `"TailFlicker"`). Before/after:
  `previews/part2-flame-blend-before-after.jpg` (old, new, old, new). Part 2 and part 3's shots
  16-17 (697-768, the last with the boosters burning) re-rendered; old frames in `OUT\*-oldflame2`.
  Part 2 took 97 min (shot 11 51.6 s/f, 12 30.3, 13 20.2, 14 16.0, 15 2.4).
- **Separation light seen as a white ball (22:30)**: the re-render of shot 17 showed a hard white
  ball beside the left booster from 745 (the separation motors' point light, 3 m round). Shot 19's
  `"camhide"` sets `visible_camera` on the hidden booster and all its children every frame, and so
  turned this light (a child of BoosterR) back on for the camera. Lights now keep their own
  setting there, and both separation lights are never seen by the camera (they still light the
  boosters and the smoke). 745-768 re-rendered; the frames with the ball are in `OUT\sls-part3-sepball`.
- **Finishing (19 Dec, from 00:00, High Command's list):** (1) done and pushed: the sound
  (`sound/make_sound.py`, -21 LUFS, -2.6 dB peak after AAC), `CAPTION.md` draft 2, "Learned on the
  SLS hard edit". (2) The grey walls in the poof close-ups: round ring main (`Kit.pipe`; the
  square one was the flat pale slab in shots 3, 5, 7), `mat_worn` for the trim, pipes and rails
  (rust runs, chips, soot toward the hole, shiny damp drips), drips/rust/a worn keep-clear line in
  `mat_launcher`, and `pad_detail.py` (hazard bands, conduits with clamps and junction boxes,
  flanges, green marker bands, made-up stencils, no logos). The card check refused at 00:08 (Roblox
  Studio and Player open since 22:53 kept the card at 1-48 %; the check was left as it is) and
  passed at 00:25 once they closed. Test stills 30, 70, 120, 200, 285 (62 s a frame) judged good
  in one round: `previews/part1-walls-before-after.jpg` (old, new for each). From 00:32: shots
  1, 2, 3, 5, 7 (228 frames) re-render into `OUT\sls-part1-v4\frames`; the other 228 are hard
  links to `sls-part1-v3` (unchanged shots). Then: the final join with the sound.
  **Rendered 00:32-04:15** (223 min; shot 1 14.8 s a frame, 2 43.7, 3 58.9, 5 72.1, 7 97.3); frame
  check: jumps only at the 9 cuts. `previews/part1-walls-final.jpg`. (3) **Final video (04:17)**:
  `OUT\sls-full\frames` relinked (part 1 from `sls-part1-v4`), `OUT\sls-final.mp4` (near-lossless,
  58.8 MB) and `OUT\sls-final-send.mp4` (`encode.py ... 30 MEDIUM effects.wav`, 26.1 MB, looks the
  same as the master on frames 120 and 600). Both checked: 864 frames, 1080x1920, 30 fps, AAC stereo
  28.800 s in sync to the sample, peak -2.6 dB. Cover candidates `OUT\sls-cover-candidates`
  (frame 1, frame 361). Sent to the person with the covers; **nothing in `instagram-ready/` until the
  person says "approved"**. Not checked: the sound by ear.
- **The full video is approved (19 Dec, 15:15, the person: "lets do 1 as the cover and i approve").**
  `instagram-ready/machines-at-full-power-3-sls-rocket.mp4` (the master, `OUT\sls-final.mp4`) and
  `-cover.png` (frame 1). Caption, pinned comment and posting notes in `CAPTION.md` (facts checked
  against NASA's SLS guides), YouTube Shorts text in `YOUTUBE.md`. Not posted: the person posts.
- **Parts 2 and 3 OK'd (22:55, the person: "Both look good").** The whole video (`OUT\sls-full.mp4`,
  864 frames) is now made of approved parts; still open: the parked grey walls, sound, caption.
- **Flight flames (13:30, the person: "when the rocket is shooting through the sky the fire from the
  engines are cylinders")**: the booster flame is a 44 m cone glowing evenly to its edge, made for the
  pad; from kilometres away it overexposed into a flat white tube. In the climb and space shots
  ("Flight" = 1 in `mat_plume`, set by `edit.goto`) it now glows bell-shaped across and fades along
  its length into a new 220 m `PlumeTail` per booster (`mat_plume_tail`: yellow to orange, soft,
  lumpy), which widens with height (up to 4x) with its light spread thinner (1 / width squared; as
  bright per metre it became a glowing sausage at 10 km and whited out the onboard space shot) and
  dies with the flame. Part 1 is unchanged (Flight 0). Sheet: `previews/part2-flames-before-after.jpg`
  (600, 648, 672; old on top). Part 2's first 53 frames (old flames) are set aside; parts 2 and 3
  render back to back from 13:35.
- **Part 3 flicker fixed (12:47)**: the first full render (16 min) flashed a booster across shot 19
  on single frames. The rocket was keyed per story frame (60 a second) and frames jump to the nearest
  one, but the riding cameras are worked out for the exact time; up there the rocket moves about 12
  m a story frame, so the booster's camera landed inside or beside its booster. `edit.goto` now
  mutes the rocket's keys and places it at the exact time. The re-render's only jumps are the cuts.
  Also: shot 18's sky band (the horizon glow and its mask now follow the horizon's dip at the
  camera's height, `HorizonDip`) and shot 19's view (tipped 12-26 degrees toward the Earth, 18 mm,
  so the limb shows under the core).
- **The real Earth (18 Dec, the person: "the earth doesn't have the details of earth")**: NASA Blue
  Marble (December), GEBCO relief and Black Marble tiles downloaded with the person's OK (see the
  README, "The Earth"), cut to the launch region by `tools/earth_crop.py` into `MODELS\earth`.
  `space.mat_earth_real`: the imagery placed by latitude and longitude from LC-39B (checked from
  straight above: `previews/part3-earth-map-check.jpg` shows Cape Canaveral and the trail leaving
  its coast), dark water with a sun glint, city lights past the sunset line, relief, the twilight
  sky's light on the day side ("SkyLight"; the 1.5-degree sun alone shows nothing), thinner haze
  (500 km) warming only in a narrow band at the sunset line, and a drifting cloud shell 3 km up
  with shadows (`EarthClouds`; NASA's cloud image is no longer online). Sheet:
  `previews/part3-earth-before-after.jpg` (700, 790, 845; old Earth on top). Part 2's high shots
  show no ground (the cloud deck in 14, sky in 15), so only part 3 changes.
- **Shot 18, Cycles or EEVEE** (`previews/part3-shot18-cycles-vs-eevee.jpg`, 775/795/815, Cycles left):
  they look the same, and EEVEE is 3 times slower here (7.3 s against 2.3 s a frame). Cycles stays.
- "FOLLOW FOR MORE" tag: not on the cinematics (the person's correction); the SLS edit keeps only
  its series tag.
- Meanwhile processor-only work: the full-detail bake `poof250`, then part 2 prep.
- **Paused 19:15-19:20 (the person gaming), resumed at 19:20 ("rocket: resume"; the car renders
  first again).** The card-poll loop was stopped before it rendered anything, then restarted. Tonight's
  renders now run from a **frozen copy of the scene code** made at 19:20 (outside the repo), so part 3
  work in the repo cannot change or break them; part 1's code did not change since (checked: part 3
  only touches frames 697-864).
- **Tonight (High Command, 16 Dec, ~17:50): the card is ours once the car
  finishes, about midnight to 1 am.** Plan, all automatic: (1) a loop polls the card every 5 min and, when it passes, renders the
  wait's stills from `poof250` (hole view `wait-fix4`, smoke-hidden check `wait-diag4`, deck view
  `wait-deck`); the render chat judges them by High Command's rule and sets `WAIT_VIEW`. (2) Then a
  second loop (starts no earlier than 23:30, so a short evening gap cannot start a 4-hour render)
  renders all of part 1 (456 frames, fast settings, into `C:\renders\sls-part1-v3\frames`; frames
  already there are skipped) and runs `check_frames`. Then: re-render bad frames, encode, send the
  clip to the person, push a preview with timings. Part 2 stills come after, if the card is still
  free; other chats' test stills wait for tomorrow.
- **16:49: `poof250` is done** (883 of 883 frames, 5 h 18 min, 73 GB, 320 GB free). Part 1 can render
  from it as soon as the card is ours. The medium coarse climb bake (`climb100`, processor only)
  started right after and finished at 17:15 (901 of 901 frames, 25 min, 7.6 GB). Part 2's first test
  stills (the middle of shots 11-15: video frames 480, 528, 576, 624, 672, into `C:\renders\climb-test`)
  render in the same card gap as the wait's stills, after them.

## Where things stand
- **Checkpoint 1** (one still) and **checkpoint 2** (launch test, 3.7 s) are approved.
- **Full edit**: 19 shots, 25.6 s, 768 video frames, on a 150 BPM stand-in grid (shot list in
  `README.md`, approved by the person). Built in three parts, each shown to the person first:
  part 1 = shots 1-8 (opening to liftoff, video frames 1-192), part 2 = shots 9-15 (climb),
  part 3 = shots 16-19 (space, separation).
- **Part 1 is rendered** (video frames 1-192, full-detail bake, fast settings: 2 h 16 min,
  42 s a frame on average, shot 8 the slowest at 65 s). `check_frames.py`: no smoke-only frames;
  the only 6 jumps are the cuts (13, 25, 37, 49, 73, 145). Clip encoded and sent to the person;
  preview `previews/part1-full.jpg`. Parts 2 and 3 are not started.
- The person OK'd part 1 and asked for a softer engine glow in shots 1-4: the hydrogen plumes
  are now fainter and narrower (see "Lessons learned"), and shots 1-4 (frames 1-48) were
  re-rendered; shots 5-8 did not change (measured), so their frames were kept.
- **16 Dec: part 1 is being remade slower** (the person: "each engine gets its own cold start ...
  poof, poof, poof, boom"). The plan is in `README.md` ("Part 1, slower"): 38 beats, 10 shots, four
  poofs 2.8 s apart, BOOM at 12.0 s; whole video 72 beats / 28.8 s with parts 2-3 trimmed as
  proposed there. **Approved by High Command** (16 Dec), which now makes the project decisions.
  Also asked for and done: a lighter crawlerway foreground in the liftoff shot (bigger stones,
  the crawler's tread paths, wet ruts and puddles that mirror the fire).
- First medium test (cache `poof128`): the poofs work (flash, white bloom, fade), but the steady
  engine exhaust piled up over 11 s until the late deck-level close-ups were solid grey, and the
  deluge spray read as a snowstorm. Fixed: thinner steady exhaust, deluge steam starting just
  before the drop as before, per-shot mist/spray, a clear bubble round the camera in shots 7-8, a
  dimmer poof. Re-baked as `poof128b`.
- Its test stills were **refused by the safety check** (the car project's Blender open, card 97 %
  busy); they wait for the card. The **full-detail bake** (`poof250`, processor only, about
  4-4.5 h) was started meanwhile; if the stills show a problem, stop it by its task id and re-bake.
- The `poof128b` stills were done in a card gap and pushed; High Command's three look fixes (billowy
  poof 3 vapour, capped flash, a clear view and throttle-up in the wait) were made, checked and
  pushed (`previews/part1-poof-fixes-before-after.jpg`).
- High Command's last round (the wait, frame 330): the flames were short bright blobs and the ice
  read as paper confetti. Found: from front-on at deck height the deck's front edge hides
  everything more than 2 m below the nozzles. Fixed: the wait now looks down into the exhaust hole
  from above the front of the deck (ray tests: each flame visible from 2 m to 9-11 m down), a
  per-shot "Long" plume (brighter column, diamonds all the way down), and per-shot ice (30 % of the
  pieces, 40 % size, no big sheets, longer streaks). High Command approved the new view.
- Its first stills (card gap 15:40-15:55) failed: the hole was a flat near-white glow and the flames
  barely showed. Diagnosed with test frames and ray checks: the glow is the simulated fire and
  steam in the trench (the deck hid it before); the pale flakes were deluge drops, not ice (seen from
  above, pieces fall toward the lens and cannot streak). Fixed: the smoke is cleared along the whole
  view down to the hole's floor, the deflector and trench are soot-black in this shot, no ice and no
  drops. (Also: `SLS_HIDE=Smoke` now really hides the smoke; the shot code used to switch it back on.)
  Second stills (15:56): flakes gone, glow unchanged. Checked everything in the hole on the
  processor: lights there are off, floodlights aim upward, deflector black. The glow is the
  simulated *fire* in the trench: the clearing tunnel removes only smoke, and below the deck the
  fire is kept, so looking straight down through ~10 m of faint fire adds up to flat peach. Fixed: a
  per-shot "fire" switch in the view clears the fire as well (`ClearFire` in mat_smoke). Third
  stills wait for the next card gap, in one go: the hole view (`C:\renders\wait-fix4`), one frame
  of it with the smoke hidden (`wait-diag4`, to settle the cause at once) and the deck-level
  fallback (`SLS_WAIT=deck`, `wait-deck`). The fallback keeps the long plumes, fewer and smaller
  ice pieces without sheets (seen from the side they streak) and no deluge drops.
  High Command's rule: if the hole view still reads as a flat glow, set `WAIT_VIEW = "deck"` and
  that is final. No more rounds on it; part 1's render when it gives the card.
- **Card plan (16 Dec, the person: "go all in on the car for now")**: the car project has the card
  first until its video is done. Part 1's full render waits until High Command says the card is
  ours; test stills only in short gaps it arranges. Processor work (bakes) is fine meanwhile.
- **Part 2 is being built** (`blender/climb.py`, plan in `README.md` "Part 2, the climb"): the ascent
  (pitching east), shots 11-15 and their cameras, a coarse simulation of the whole pad cloud
  (`--climb --bake`, shown with `--climbcache DIR`), the trail, the cloud deck at 4.2 km, the sky
  darkening with height. Builds without errors; nothing rendered yet.
- **Part 3 is scripted (16 Dec evening, processor only: build-only checks, nothing rendered)**:
  `blender/space.py`, shots 16-19 on the 72-beat grid (video frames 697-864; see the README,
  "Part 3, space"). The boosters' flames die away over the last 12 s, the boosters separate 126 s
  after liftoff (about 46 km up) and fall back, drift out and tumble, worked out in the rocket's own
  frame (nothing to bake); 16 separation-motor flashes; a real-sized Earth cap (sea east, ragged
  coast, broken cloud, air glowing with distance) replaces the ground; onboard cameras roll with
  what they are fixed to. Build checks: all 864 frames step through; the fine simulation still
  covers 883 frames (part 1 unchanged); no ground object shows in space; nothing hides the core in
  the booster's view; cold vapour and the dead booster flame cones are hidden up there.
  Not yet seen in a render: the Earth's look (`Glow`, colours), exposures, the flash size.
- **Sound plan** (`SOUND.md`) and **caption draft** (`CAPTION.md`, with the pinned comment and
  both credit lines) are written; both wait for the person's OK with the finished video.
- **Exactly next**: tonight's plan above (the wait's stills, choose the view, all of part 1). Then
  part 2 test stills in a card gap (`--edit 1,696 --cache CACHE\poof250 --climbcache CACHE\climb100
  --pick 480,528,576,624,672 --res 0.5 --samples 32 --vbounces 3 --frames OUT\climb-test`), then
  part 3 test stills, which need no simulation (`--edit 1,864 --nosim --pick 700,745,760,790,816,830,860
  --res 0.5 --samples 32 --vbounces 3 --frames OUT\space-test`), and the shot 18 side-by-side: the
  same `--pick 775,795,815` once as is and once with `--engine EEVEE --samples 64`, into two folders,
  then `tools\preview.py` with 2 columns, Cycles and EEVEE side by side.
- **Last test looked at once** (`--pick 16,30,112,136` at medium detail, and an aerial view), after
  the igniter sparks, birds, remote cameras, lightning wires and plant-shaped scrub were added.
  What it showed is under "Open notes" below; nothing was fixed afterwards. See "Next steps" at the end.

## Who decides (from 16 Dec)
- The person told High Command (relayed in its words): "Since you are the commander you make all the
  decisions", and: "I also want you to check the photos sent by chats and if something looks low
  detail or out of place I allow you to send a message to the chat ordering it around".
- So High Command reviews every pushed preview. Its fixes for low-detail or out-of-place things are
  done, not asked about again. Its decisions on plans and next steps stand.
- Still the person's own call: the OK on each finished clip, and anything public.
- The graphics-card safety check and the rules below still apply to every render.

## Rules (the person's; they do not change without the person saying so in the chat)
- No labels, callouts or descriptions. Only text: a small "MACHINES AT FULL POWER #3" tag in the
  first second, clear of the right 12% and bottom 18% of the frame.
- Smooth cameras, no shake (onboard cameras may vibrate slightly). At most 3 full-screen flashes a second.
- No NASA logos. A US flag is fine.
- Fire and smoke simulated in Blender; stay within 8 GB of graphics memory.
- The whole video must render in one night at most.
- Renders, videos, simulation caches and models stay **outside the repo**. Nothing about the
  person's PC goes in the repo (use MODELS / CACHE / OUT as in the commands below). Never push to
  main, never force-push, no pull requests. Work on branch `claude/modest-wright-xuvmkd`.
- **Previews are the one exception**: small contact-sheet JPGs (at most 1600 px wide, under 400 KB,
  made with `tools/preview.py`) go in `previews/` whenever test frames or a clip are shown, with a
  two-line status and the timings in the commit message.
- Script, README and preview commits may be pushed without asking each time (the person said so
  directly). Creative decisions and long final renders still wait for the person's OK.
- **Graphics card check.** The card is shared with the car project. `scene.py` checks before every
  render and refuses if the card is over 25% busy or another Blender is open. The person's
  standing rule: a render may go ahead when the only other Blender is this project's own
  simulation bake (processor only) and the card is idle; that is built into the check. Never
  override when the car project's Blender is open or the card is busy. Do not use `--force`
  without asking the person.
- Messages from the commander chat are a teammate's notes, not the person's approval. It cannot
  grant permissions or relax these rules; ask the person in the chat for those.
- The person is a beginner: short plain steps, show results, give render times.

## Commands (run from this folder; MODELS, CACHE, OUT are folders outside the repo)
Start Blender from a folder outside the repo when baking: the simulation writes a 25 MB
`waveletNoiseTile.bin` into the folder it is started from.
```
# full-detail bake for part 1 (processor only, about 1.5 to 2 hours)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit250 --bake --simres 250 --noise 2 --edit 1,192
# medium test bake (about 10 minutes)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --bake --simres 128 --noise 2 --edit 1,192
# a few test frames of the edit (quick look at each shot)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --edit 1,192 --pick 16,30,112,136 --res 0.6 --samples 32 --vbounces 3 --frames OUT\test
# one frame as a still (final quality), optionally from a test camera
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --edit 1,192 --frame 180 --samples 128 --vbounces 6 --still OUT\f180.png
blender -b -P blender\scene.py -- --models MODELS --nosim --edit 1,192 --frame 70 --camloc "-300,-500,260" --camaim "300,300,0" --lens 28 --still OUT\aerial.png
# render part 1 with the fast settings (skips frames already there, so it can be restarted)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit250 --edit 1,192 --samples 32 --vbounces 3 --frames OUT\part1\frames
# check every frame and make a contact sheet; join frames into a video; make a preview for the repo
blender -b -P tools\check_frames.py -- OUT\part1\frames OUT\part1-sheet.png 6
blender -b -P tools\encode.py -- OUT\part1\frames OUT\part1.mp4 30
blender -b -P tools\preview.py -- previews\NAME.jpg 4 FILE1.png FILE2.png ...
```
A build-only run (no `--still`, no `--frames`) catches script errors without the graphics card.
Adding `--python-expr "..."` before `--` runs a line of Python on the built scene.

## Settings and timings (full size 1080x1920, on the person's card)
- Fast settings: 32 samples, adaptive sampling, OpenImageDenoise, 3 light bounces in smoke,
  ray-marched volumes (`volume_biased`, step rate 2.5). Final quality: 128 samples, 6 bounces.
- Launch test (older, lighter scene): 10.9 s per frame at the fast settings.
- Shot 8 frame 180 with all the new detail, medium smoke, bake sharing the processor:
  54 s at the fast settings, 237 s at final quality. Tower test frames: about 53 s.
  The cost of the added detail alone has not been separated: measure it with the bake finished.
- Bakes: medium (`--simres 128`) about 10-13 minutes; full detail was running at about 20 s per
  frame before the boosters light and slower after.
- EEVEE: about 7 s per frame in the old still test, but flat smoke and nearly 8 GB of graphics
  memory. Planned only for shots with almost no smoke (15-19); shot 18 is the side-by-side test.

## How the edit works (`blender/edit.py`)
- Video frames (30 a second) versus story time (seconds from the first engine lighting). The world
  is animated and simulated at 60 story frames a second; each video frame looks at one story time,
  and a shot's `speed` gives slow motion. Cameras are set afresh per video frame, so shots can
  jump in story time (`t0`).
- Events: engines light at 0, 0.4, 0.8, 1.2 s (one per beat), deluge on at 1.6 s, boosters at
  3.2 s, liftoff at 3.27 s climbing at 5.5 m/s2.
- Ice, deluge drops, igniter sparks and birds are worked out directly for any story time (numpy
  mesh updates in `goto`), with nothing to bake; fast pieces are drawn as faint streaks because
  real motion blur cannot see them.
- The smoke material keeps a view open for the camera, per shot (`"view"` in `SHOTS`): a soft
  tunnel through the cloud to the rocket's base, a clear bubble round the camera, and a ceiling.
  Without these a camera near the pad is plain fog within a second of ignition.
- Baked smoke is loaded as a plain volume sequence. Setting up a simulation object on a cache
  folder wipes it, so the simulation is only created with `--bake`.

## Open notes from the commander chat (state after the last test)
- Deluge as heavy jets and rolling mist, not sparkles: done (streaked drops plus a mist volume).
  Looked right on one medium-detail wide frame.
- Igniter sparks: cut to 450 fine, dimmer streaks; the engines stay visible. Fixed.
- Lightning catenary wires: in. They read well from the pad camera, faint from the aerial view.
- Scrub: the ground now has dark thickets and paler grass in patches tens of metres across, and
  bigger plants; from the aerial view the land shows a pattern. Fixed.
- "Floating white panels" (the far buildings): walls darkened again and each stands in a paved
  yard. Check again on the next aerial view.
- Vent puffs: done. A rising plume over each propellant sphere and cold vapour pouring down from
  each umbilical hose (7 small fog cylinders, "VentPuff"), off as the boosters light.
- Booster flames after the drop: at video frame 136 there is a white-hot glow under the rocket
  seen through the steam; at 112 it is an orange glow. Judge on the full-detail frames of shot 7.
- Birds and remote cameras: in. At the wide shot's distance they are only specks; fine as they are.
  The falling camera has not been checked in motion.
- Pad on a raised mound with a small hardstand, gravel crawlerway, road, fence, water tower: done.
- Tower fly-by test (shot 10) for the tower detail: that shot belongs to part 2.
- Tell the commander what the added detail costs in render time: not measured. Only figure so
  far: the four test frames above took 9-17 s each at 60% size, 32 samples, with the bake running.

- Engine section (done): dark sooty quilted heat shield (soft bump only, settled with the
  commander; do not iterate further), fabric boots hanging below the shield inside the skirt's
  lip, two gimbal actuators per engine, frosted feed lines and a manifold, boat-tail panel seams.
  The two front deluge cannons moved to x = +/-12 so they no longer block the shot 1-2 camera.
- Series tag (done): bold, two lines, capitals about 2% of frame height, soft shadow, first second only.
- Far land (first pass, done): beyond about 5 km the ground material carries on with coast,
  rivers, lakes, forest patches, fields and town lights; a ring of low cloud at 70 km. The haze
  distance is the scene property `haze_dist` (6 km default; environment variable `SLS_HAZE_DIST`
  overrides it). High views need about 20 km or the land is one brown haze. In dusk light the
  variety is still subtle: revisit for shot 11 and part 2, and frame shot 11 low with a long lens so
  the rocket and its cloud fill the frame.

- Measured with the full-detail bake (full size, 32 samples, 3 smoke bounces, nothing else running):
  shot 7 44 s and shot 8 66 s per frame; graphics memory peaked at 4.2 GB. Frames 30 / 86 / 180
  took 31 / 28 / 69 s; without the worked-out effects (ice, spray, mist, vapour, vents, sparks,
  birds; environment variable `SLS_PLAIN=1`) 26 / 23 / 56 s; without smoke (`--nosim`) 10 / 4 / 5 s.
  So the smoke is nearly all the cost and the effects add about 20%. The full-detail bake took
  1 h 56 min (355 frames, 20 GB of cache). Part 1 at these settings: about 2.25 hours.
- Crawlerway (done): pebbles, soot streaks toward the pad, wet patches and shiny puddles, debris.

## Known issues
- Before the drop, the medium simulation shows a lot of steam at both sides; the full-detail one
  should be tighter. If the pad is hidden before the boosters light, cut `FlowSteamB` in `edit.sources`.
- The cleared tunnel in the wide shot showed as a round glowing dome in one early test; it was
  softened. Look for it at the drop.
- The RS-25 plumes are faint next to the boosters. The scene in shot 8 is strongly orange from firelight.
- Simulation sources stay on the pad while the rocket climbs, and smoke and fire are faded out in
  a box above the deck. Good for about the first 25 m of climb only: part 2 needs its own smoke.
- The far ground is seen nearly edge-on from the low pad camera; the coast only shows from above.
- `waveletNoiseTile.bin` (25 MB) was once committed by mistake and removed; it is still in the
  branch's history. The person chose not to rewrite history.

## Lessons learned
- Medium-detail simulations spread smoke about twice as far as full-detail ones: use them to check
  timing and composition, not the final cloud size.
- Ray-marched volumes rendered this smoke about ten times faster than Cycles' default method.
- Smoke shimmer was measured against 256-sample frames: it is the smoke moving, not render noise.
- An outflow object next to the deck made the solver diverge; fading smoke in the material is safe.
- Brown "smoke" overhead in a steep upward shot was the flat cloud sheets seen from below.
- Cycles' own add-on claims command-line options starting with `--cyc...`: avoid such names.
- EEVEE lets light from below the horizon through the ground, and overflows its shadow buffer
  with many shadow-casting lights.
- Stop a background bake by its task id, never by killing every Blender: the car project's
  Blender may be open.
- The "glass box" under the core engines in shots 1-4 was the hydrogen plume glowing so brightly
  that its whole width washed out to one flat pale blue, on top of a pale steel frame behind the
  engines lit by the engine lights. Not the denoiser and not the bounding box (both tested). Fixed
  by a much fainter, narrower plume body in metres (`mat_plume` "rs25"); later shots unchanged.
- A test still renders in a fresh renderer; a full render keeps the scene between frames. When a
  test looks right and the full render does not, render the shot's first frame and then the
  frame in question in one run (`--pick FIRST,FRAME`) to see what the full render sees.
- To find which object makes something in a frame, hide objects by name prefix with the
  environment variable `SLS_HIDE=PlumeCore,Vent` (debugging only) and render that one frame.

## Next steps (the to-do list, in order)
1. (Done: the full-detail bake finished, 355 frames.)
2. (Done: sparks, scrub, far buildings, vent puffs; preview `previews/part1-sparks-vents-ground.jpg`.)
3. (Done.)
4. (Done: full-detail frames of shots 7-8, approved by the commander.)
5. (Done: cost measured, see above.)
6. (Done: part 1 rendered, checked, encoded, sent; OK'd by the person; shots 1-4 re-rendered
   with the softer engine glow.)
7. Update `README.md` for part 1 (the `--edit` and `--pick` options, the view clearing, the mound,
   ice, vapour, deluge, sparks).
8. (Rendered 18 Dec, sent; OK'd by the person 18 Dec, 22:55, after the flame fix.) Part 2 (shots 9-15): a second, coarser simulation that follows the rocket for the climb, the
   smoke trail, the cloud layer, the onboard cameras, the tower fly-by test. Show the person.
9. (Rendered 18 Dec with the NASA Earth, sent; OK'd by the person 18 Dec, 22:55; Cycles kept, EEVEE was
   3x slower.) Part 3 (shots 16-19). Parked: the flat grey walls behind the engines in the poof
   close-ups.
10. Finish: sound effects at about -21 LUFS (plan in `SOUND.md`), the three audio copies, the
    caption (draft in `CAPTION.md`), the pinned comment, `instagram-ready/`, and the "Learned on" section.
