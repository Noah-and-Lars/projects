# Who gives the orders? (SCP Foundation chain of command explainer)

A 2 minute 12 second, vertical (1080x1920), pixel-art explainer video about the **SCP
Foundation's** chain of command: every role, from the O5 Council at the top to Class-D at
the bottom. It is drawn entirely by code, in the same style as the other explainer videos
in this repository. There is no video editor and no drawing program involved.

The SCP Foundation is a shared, fictional universe written by the community at the
[SCP Wiki](https://scpwiki.com/). See "Licence and credit" at the bottom: it matters.

## The story

| Time | What you see |
| --- | --- |
| 0:00 | Alarm. The "tower": every group on its own floor. Title: WHO GIVES THE ORDERS? Then the camera flies to the top. |
| 0:06 | **1 Command**: O5 Council, Ethics Committee, Site Director |
| 0:19 | Security clearance levels 0 to 5, then personnel classes A to E |
| 0:29 | **2 Site staff**: Researcher, Containment Specialist |
| 0:38 | **3 On-site security**: Security Officer, Tactical Response (Rapid Response Team), Security Director |
| 0:50 | **4 Mobile Task Forces**: a fast roster of eight (Epsilon-11, Nu-7, Alpha-1, Omega-1, Beta-7, Eta-10, Mu-4, Tau-5) |
| 1:16 | **5 Field + cover-up**: Field Agent, cover-up team, amnestic team |
| 1:28 | **6 Internal watchers**: Internal Security, Intelligence Agency |
| 1:37 | **7 Crisis + clean-up**: Containment Engineer, medical team, clean-up crew, warhead operator |
| 1:53 | **Class-D**: the bottom |
| 1:58 | Recap: down the whole tower, then all of it in one shot |
| 2:06 | Credits and licence, then back to the first frame so it loops |

Each character gets a "hero shot" with a personnel-file card: name, nickname, one line
about the job, usual clearance level, and who they answer to (where the wiki says).
The strip along the bottom is the chain of command; it fills in as the video goes.

## Where the facts come from

Roles tagged `WIKI` in `src/roles.js` are named in the SCP Wiki's own guides ("Security
Clearance Levels", "Task Forces", "Departments"). The clearance level names, the class
letters, the eight task forces and their nicknames are as the wiki gives them.

Some roles the video covers are **not** from those guides. They come from games and
role-play communities, or only from the wiki's longer, partly unofficial department lists.
They carry a small tag on screen so nobody mistakes them for wiki canon:

| Role in the video | Where it comes from |
| --- | --- |
| "Rapid Response Team" (the name) | Fan name. The wiki calls them tactical response officers / response teams. |
| Internal Security Department (ISD), Intelligence Agency (IA) | Fan lore; they appear only in the wiki's unofficial department lists. |
| Cover-up / disinformation teams, medical teams | Wiki department lists, not the main guides. |
| "Amnestic teams" (the name), clean-up / sanitation crews | Fan names. Amnestics themselves are from the wiki. |
| Warhead operators | The wiki says sites can have "on-site nuclear warheads"; the operator role is fan lore. |

Things kept simple on purpose: who each role "answers to" is only shown where the wiki's
guides say so. The wiki itself says clearance is about need-to-know, not rank.

## Character designs

Every character is an original blocky design built from boxes (`buildPerson` in
`src/models.js`, outfits in `src/roles.js`). The colours and kit follow how these teams are
usually shown in SCP role-play games (white-jacket guards, orange-and-grey Epsilon-11, blue
scrubs for medics, orange-and-white Class-D), without copying any game's models, logos or
textures. No images from the wiki or from games are used, and no game is named on screen.

### About the terminal window

The terminal on the Debuggers' shot is written to look like the real thing: a real prompt,
real commands (`ps` lists running programs, `grep` filters the list, `kill -9` stops one)
and output in the usual layout. To change it, edit `TERMINALS` in `src/timeline.js`.

## Set-up on a Mac (one time)

1. Install **Node.js** (version 20 or newer) from <https://nodejs.org> (pick the "LTS" download and run it).
2. Install **ffmpeg**. If you have Homebrew:

   ```bash
   brew install ffmpeg
   ```

3. Open the Terminal app, go into this folder, and install the project's parts:

   ```bash
   cd scp-foundation-explainer
   ```

   ```bash
   npm install
   ```

   ```bash
   npx playwright install chromium
   ```

## Making the video

```bash
npm run all
```

That makes the music (`out/music.wav`) and then the video (`out/final.mp4`). It takes about 7 minutes.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run stills` | Saves one still picture per shot to `out/stills/` (quick check) |
| `npm run preview` | Half-size silent video, `out/preview.mp4` (faster) |
| `npm run music` | Only the soundtrack |
| `npm run video` | Only the video (uses the soundtrack if it exists) |
| `npm run lineup` | Character line-up sheets in `out/lineup/` |
| `npm run serve` | Plays it live in your browser at <http://localhost:8080> |
| `npm run instagram` | Copies the finished video and a cover picture into `../instagram-ready/` |

To grab any single moment: `node tools/render.js at 12.5` (the number is the time in seconds).

## Where things are

| File | What is in it |
| --- | --- |
| `src/timeline.js` | **Start here.** The running order (`ORDER`), all the timing and most words on screen. Picture and music both read it. |
| `src/roles.js` | The cast: each role's name, nickname, job line, source tag and outfit. |
| `src/models.js` | The 3D models: the blocky people, what they hold, the stage and the tower. |
| `src/scene.js` | The "director": places the people and moves the camera for each kind of shot. |
| `src/materials.js` | Colours and the pixel-art shading. |
| `src/pixelpass.js` | Outlines and the glow round lights. |
| `src/hud.js` | Everything drawn on top: title, banners, personnel-file cards, keycard rows, the chain strip, the terminal, credits. |
| `tools/music.js` | The soundtrack, made from maths (no samples). |
| `tools/render.js` | Draws every frame in a hidden browser and hands them to ffmpeg. |

### Easy things to change

- **How long each shot lasts, and the order**: `ORDER` at the top of `src/timeline.js`.
- **Words on a character's card**: `name`, `nick`, `job` in `src/roles.js`.
- **An outfit**: the `look` of that role in `src/roles.js`.
- **How guns are carried**: `HOLDS` in `src/models.js` (`low` is the rifle carry).
- **Less shake and flash**: lower the strengths in `HITS` in `src/timeline.js`.

## Licence and credit

Content relating to the SCP Foundation, including the SCP Foundation logo, is licensed
under Creative Commons Sharealike 3.0 and all concepts originate from <https://scpwiki.com/>
and its authors. This video and this project folder (code and artwork), being derived from
this content, are hereby also released under
[Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

That means: anyone may share or remix this video, as long as they give the same credit and
keep the same licence. When posting it, put this line in the caption:

> Based on the SCP Wiki (https://scpwiki.com) and its authors. Licensed CC BY-SA 3.0: https://creativecommons.org/licenses/by-sa/3.0/

Wiki pages used as sources:

- "Security Clearance Levels": <https://scpwiki.com/security-clearance-levels>
- "Task Forces": <https://scpwiki.com/task-forces>
- "Departments": <https://scpwiki.com/departments>
- "Ethics Committee Orientation" by "Voct": <https://scpwiki.com/ethics-committee-orientation>
- "Licensing Guide" by "DrClef": <https://scpwiki.com/licensing-guide>

(The authors of the first three pages still need to be looked up and added before release.)

Other credits: font "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`);
3D library three.js (MIT licence).
