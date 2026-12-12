# Who runs the Foundation? (SCP Foundation chain of command explainer)

A vertical (1080x1920) pixel-art explainer video about the **SCP Foundation's** chain of
command: every role, from the O5 Council at the top to Class-D at the bottom. It is drawn
entirely by code, in the same style as the other explainer videos in this repository.

**Status: work in progress.** The cast of 26 characters is designed (first checkpoint).
The full video comes next. The planned running order is in `src/timeline.js` (`PLAN`).

## Where the facts come from

The SCP Foundation is a shared, fictional universe written by the community at the
[SCP Wiki](https://scpwiki.com/). Roles marked `WIKI` in `src/roles.js` are named in the
wiki's own guides ("Security Clearance Levels", "Task Forces", "Departments").

Some roles the video covers are **not** from those guides. They come from games and
role-play communities, or only from the wiki's longer, partly unofficial department lists.
They are tagged on screen so nobody mistakes them for wiki canon:

| Role in the video | Where it comes from |
| --- | --- |
| "Rapid Response Team" (the name) | Fan name. The wiki calls them tactical response officers / response teams. |
| Internal Security Department (ISD), Intelligence Agency (IA) | Fan lore; they appear only in the wiki's unofficial department lists. |
| Cover-up / disinformation teams, medical teams | Wiki department lists, not the main guides. |
| "Amnestic teams" (the name), clean-up / sanitation crews | Fan names. Amnestics themselves are from the wiki. |
| "Alpha Warhead" (the name) | A game term. The wiki only says sites can have "on-site nuclear warheads". |

## Character designs

Every character is an original blocky design built from boxes (`buildPerson` in
`src/models.js`, outfits in `src/roles.js`). They follow the common idea of each role
(for example orange jumpsuits for Class-D), not any one artist's drawing or any game's
model. No images from the wiki or from games are used.

## Commands (so far)

```bash
npm install
```

```bash
node tools/render.js lineup
```

Saves the character line-up sheets to `out/lineup/`.

```bash
node tools/render.js hero all
```

Saves one hero shot per character to `out/hero/`.

## Licence and credit

Content relating to the SCP Foundation, including the SCP Foundation logo, is licensed
under Creative Commons Sharealike 3.0 and all concepts originate from <https://scpwiki.com/>
and its authors. This video and this project folder (code and artwork), being derived from
this content, are hereby also released under
[Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

Wiki pages used as sources:

- "Security Clearance Levels": <https://scpwiki.com/security-clearance-levels>
- "Task Forces": <https://scpwiki.com/task-forces>
- "Departments": <https://scpwiki.com/departments>
- "Ethics Committee Orientation" by "Voct": <https://scpwiki.com/ethics-committee-orientation>
- "Licensing Guide" by "DrClef": <https://scpwiki.com/licensing-guide>

(Authors of the first three pages still need to be looked up and added before release.)

Other credits: font "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`);
3D library three.js (MIT licence).
