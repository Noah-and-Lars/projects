# Roblox car edit – plan

A ~15–18 s portrait (1080×1920) cinematic car edit in Roblox Studio, cut to the person's song. No text, no follow tag. It ends on the opening shot so it loops.

## Song
"Play Date" (slowed + reverb). The person adds the audio themselves in Instagram. The audio is never stored in the repo. Cuts land on its beats.

## Car
- **Final car:** to be decided. Leaning towards a Lamborghini Revuelto, CC BY. Real badges are allowed in car edits (the person's rule).
- **Rejected:** "Ferrari Daytona SP3 | vecarz". It is CC BY-NC-SA, and it looks like an Assetto Corsa mod rip (its root node is named `..._KN5`).
- **Test cars only, never in the final video:**
  - a free Creator Store sports car (Venom GT shape), with all 46 of its scripts deleted
  - later, the Koenigsegg CC850, which is flagged as a likely game model
- **Prep for real models:** a Blender background script with no window.
  - Delete hidden parts.
  - Cut meshes into pieces under 20K triangles, with no decimation of visible surfaces.
  - Textures at most 1024 px.
  - Weld into one Model with RenderFidelity Precise.
  - Run it only when no Blender render is running.
- **Scale:** 1 stud = 0.345 m, so the dummy is 1.75 m tall. The car is at real size (about 4.6 m long).

## Character
A blank classic Roblox dummy, as the person chose:
- pale grey-blue blocky body
- darker grey torso
- classic smile face

## Scene ("black studio")
- Near-black glossy baseplate.
- Black sky, with fog and haze hiding the edges.
- Future/Realistic lighting.
- A long overhead light strip, so reflection lines glide along the paint as the camera slides.
- One coloured rim light behind the car, picked to suit the paint.
- Bloom on the head and tail lights.
- Light depth of field on close shots.
- No props.

## Animations (keyframes editable in Studio's Animation Editor)
1. **Hood sit:** sitting on the front edge of the hood, leaning back on both hands, legs angled forward with feet just above the ground, with slow breathing.
2. **Hand-on-car walk:** walks front to back along the driver's side in about 3.4 s. The left hand slides on the paint (an IK hand pinned to a path that follows the body's curve). The camera is at waist height, sliding sideways alongside.
3. ~~Mirror wipe~~: dropped by the person.

**Re-fitting to a new car:** move the Attachments in the car's `CarRoot` part:
- `SitHips` – the hood point under the pelvis
- `SitHandL` and `SitHandR` – the palms on the hood
- `SideHand1..N` – the paint surface at hand height, front to back

## Edit
- About 15–18 shots of 0.5–1.5 s each, on the beat.
- Mostly sideways camera slides (trucking/parallax) at several heights. Push-ins are rare.
- Open on a low hero hood shot that moves within the first 0.3 s.
- End on the opening shot so it loops.

## Recording
- Scripted camera, 1080×1920, highest quality.
- Only when the graphics card is free (no Blender render running).
- A true 1080×1920 capture needs the screen rotated to portrait and Studio's side panels hidden.

## Previews
Small JPG contact sheets go in `roblox-series/previews/`. No video goes in the repo. The person gives the final approval.
