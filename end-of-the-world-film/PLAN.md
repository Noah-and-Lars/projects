# "The End of the World": a personal short film (plan, 24 Dec 2026)

A personal project, **not for posting**: the Instagram rules (hook in the first second, vertical, loop, safe areas,
follow tag) do not apply. A slow, sad film set to "The End of the World" by Sienna Spiro, from the start of the song.
Cuts follow the mood, not the beat.

**Story:** a world ends quietly. Then we see that every other world is destroying itself in the same way, and none of
them noticed the black hole swallowing them all. No words on screen.

**Format:** 1920x1080 (16:9), 24 fps, ~92 s = 2,208 frames. Realistic Blender CGI.

| # | Scene | Length | Frames |
| --- | --- | --- | --- |
| 1 | A quiet, empty town in strange orange light, washing moving on a line | 10 s | 240 |
| 2 | An empty playground, one swing still moving | 8 s | 192 |
| 3 | A silo in a wheat field: the hatch opens, light and smoke pour out | 10 s | 240 |
| 4 | **The person's key shot:** following a missile up, ~2 s inside the clouds, then out above them: an orange horizon with many more missiles rising through the clouds in the distance | 15 s | 360 |
| 5 | From space: glowing lines curve around Earth; the first small explosions light its dark side | 10 s | 240 |
| 6 | **The reveal:** the camera slides past Earth and a massive black hole fills the screen | 12 s | 288 |
| 7a | Separate cut: a slow slide past one Earth-like planet, close, tiny explosions flickering all over it | 7 s | 168 |
| 7b | Wide: many Earth-like planets, all flickering the same way, tiny beside the black hole | 12 s | 288 |
| 8 | The flickers go out one planet at a time, then black | 8 s | 192 |

## Decided by the person
- Scene 4 as described; many planets dwarfed by one massive black hole; small explosions on **every** planet, to show
  they all have the same problem.
- The missiles are **NOT** fired at the black hole. Every world is at war with itself.
- Personal project, not a reel. The song starts from its beginning; matching the beat is not needed.

## Suggested by the planning chat (easy to change)
Widescreen, 24 fps, the ~92 s length, scenes 1-3, the scene order and the ending.

## Look
- The light in scenes 1-4 is a strange orange (never explained; the black hole's ring in scene 6 has the same colour).
- Explosions: small orange-white pops seen only from space, with a soft glow spreading through the clouds and a faint
  ring. Glowing discs and lights, no smoke simulation. The same look on Earth and every other planet. Small and
  scattered, never a full-screen flash.
- Planets: each has its own land shapes, ocean colour and clouds, so they read as other worlds, not copies of Earth.
- Inspiration is only the feeling of a film with worlds colliding: no Marvel shots, names, logos or designs.
- No gore, no people harmed on screen, no city hit up close. Missiles are plain: no flags, no real markings.

## How to build it
- **Missile:** simple, built in Blender. Shape and flame only need to look right on film.
- **Scene 4 (hardest, build first):** volume clouds on an 8 GB card. Try a cloud layer with a few detailed clouds near
  the camera and cheap ones far off. Distant missiles: a small glow plus a simple trail, no simulation. See
  `jet-intercept/CLOUDS.md` for what already worked, and the smoke lessons from the SLS edit in `EXPLAINER-VIDEOS.md`.
- **Scene 3:** the only scene that needs a real smoke simulation.
- **Earth:** NASA Visible Earth pictures (day, night lights, clouds); check the usage terms and credit NASA.
- **Black hole:** made in Blender (a dark sphere, a glowing ring, light bending in the shader). The library's "Theia
  Prime F" model (CC BY) is a fallback.
- **Town, playground, field:** CC0 / CC BY parts, or built by hand. Not chosen yet; log each in `MODEL-LIBRARY.md`.

## Render time (a rough guess until tested)
At 30-60 s a frame, 2,208 frames take about 18-37 hours on the card. Render one scene per night, as image sequences so
a stopped render can continue. Measure real frame times on the test stills and update this.

## Sound
The person adds the song to the finished film on the PC. The song and the video never go in the repo.
