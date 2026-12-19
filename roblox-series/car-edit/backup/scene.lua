-- Car edit scene backup (exported from Studio). Positions in studs; 1 stud = 0.345 m.
-- Car: test car centred at the origin, nose toward -Z, driver's side = -X.
-- fit = the CarRoot attachments the animations use (world positions on the test car).
return {
	fit = {
		SitHips = {0, 1.6124, -5.9},
		SitHandL = {-1.3, 1.9854, -4.4},
		SitHandR = {1.3, 1.9854, -4.4},
		SideHand11 = {-2.42, 1.85, -5},
		SideHand1 = {-2.79, 1.95, -4}, SideHand2 = {-2.63, 1.95, -3}, SideHand3 = {-2.21, 1.95, -2},
		SideHand4 = {-2.19, 1.95, -1}, SideHand5 = {-2.22, 1.95, 0}, SideHand6 = {-2.18, 1.95, 1},
		SideHand7 = {-2.42, 1.95, 2}, SideHand8 = {-2.74, 1.95, 3}, SideHand9 = {-2.98, 1.95, 4},
		SideHand10 = {-2.84, 1.95, 5}, SideHand12 = {-2.45, 1.95, 5.8},
	},
	-- StudioLights folder: anchored, CanCollide/CanQuery off; Neon strips are visible, the rest Transparency 1.
	lights = {
		{ name = "OverheadStrip_L", size = {0.35, 0.12, 22.94}, pos = {-1.092, 11.168, -0.067}, look = {0, 0, -1}, neon = true, light = "SurfaceLight", face = "Bottom", brightness = 1.2, range = 16, angle = 70, color = {235, 238, 255} },
		{ name = "OverheadStrip_R", size = {0.35, 0.12, 22.94}, pos = {1.108, 11.168, -0.067}, look = {0, 0, -1}, neon = true, light = "SurfaceLight", face = "Bottom", brightness = 1.2, range = 16, angle = 70, color = {235, 238, 255} },
		{ name = "RimLight", pos = {0, 7.17, 15.43}, look = {0, -0.2082, -0.9781}, light = "SpotLight", face = "Front", brightness = 3.2, range = 26, angle = 55, color = {255, 70, 140}, note = "pick the colour to suit the real car" },
		{ name = "SideKick_Driver", pos = {-13, 3.4, 0}, look = {0.992, -0.1263, 0}, light = "SpotLight", face = "Front", brightness = 1.6, range = 24, angle = 80, color = {210, 220, 255} },
		{ name = "SideKick", pos = {11.008, 3.268, -2.067}, look = {-0.9832, -0.0358, 0.1788}, light = "SpotLight", face = "Front", brightness = 0.7, range = 18, angle = 55, color = {210, 220, 255} },
		{ name = "FloorPool", pos = {0.008, 15.668, -0.067}, look = {0, -1, 0}, light = "SpotLight", face = "Front", brightness = 0.8, range = 22, angle = 40, color = {200, 205, 225} },
	},
	-- Lighting: ClockTime 0, Brightness 0, Ambient black, OutdoorAmbient (4,4,6), LightingStyle Realistic,
	-- Sky with no stars/sun/moon, FogColor black. Atmosphere "Haze": Color (10,10,14), Decay black, Glare 0.
	lighting = { fogStart = 25, fogEnd = 95, envDiffuse = 0.1, envSpecular = 1, hazeDensity = 0.35, haze = 0.6,
		bloomIntensity = 0.8, bloomSize = 24, bloomThreshold = 1.4, floorColor = {8, 8, 10}, floorMaterial = "SmoothPlastic", floorReflectance = 0.4 },
	-- Wet floor (v2): Baseplate Color (10,10,13), SmoothPlastic, Reflectance 0, Transparency 0.32 (see-through glass).
	-- Under it, folder FloorReflection = a clone of the car (CarRoot removed, no collisions/queries/shadows) turned
	-- 180 deg about Z through the origin, plus every StudioLights light mirrored to y -> -y (SurfaceLight face Top, 0.8x brightness).
	-- FloorPool spot: brightness 1.4, angle 55, range 24. Dummy reflection + ripples: roblox-scripts/CE_Water.client.lua.
	-- REAL CAR (workspace.BMW): "BMW M4csl" by Mpgs Studios, CC BY 4.0. Prepped with blender/prep_bmw.py
	-- (195 pieces < 20k tris, 4.80 x 2.06 x 1.40 m). Uploaded Model assets: 102910026101416, 78151377255185,
	-- 123662474314056, 114370485845255, 130367747784965, 80907713483801. After insert: each group PivotTo(CFrame.new()),
	-- then all parts in one Model, turned -90 deg about Y (nose to -Z), ScaleTo(1/0.345), floor at y=0.
	-- Looks per piece are in bmw_prep/bmw_looks.json (paint = glossy black, Reflectance 0.22).
	-- v2 (19 Dec): the source body is separate flat quads ("pixel squares" in Roblox). prep_bmw.py now welds
	-- (remove doubles 0.3 mm) + shades smooth with sharp edges above 35 deg; output bmw_prep/v2 (190 pieces),
	-- uploaded as revision 2 of the same 6 asset ids. After insert the parts needed a further +90 deg about Y.
	-- Looks copied from the v1 parts by name (old car kept as ServerStorage.BMW_v1). FloorReflection.CarReflection rebuilt.
	-- Roof trim Circle.008 and hood trim Circle.003 (look Car_chrome) were glowing red Neon: now SmoothPlastic (14,14,16),
	-- Reflectance 0.25, attribute WasNeonRed. Grille outline Circle.001 stays red Neon.
	-- Badges (the source has no textures; the discs were always blank): BMW.Badges = 6 invisible parts with a SurfaceGui
	-- roundel (chrome rim, black ring, B M W letters, blue/white quarters drawn with UIGradient + a rect clip; no uploads):
	-- Roundel_Front on Logo Mesh.003 (d 0.21), Roundel_Rear on Logo Mesh.002 (d 0.21), 4 wheel caps (d 0.15).
	-- Logo Text* parts: letters silver (225,228,235) Refl 0.05; M stripes blue (0,150,220) / violet (45,45,150) / red (215,30,40).
	-- "M4 CSL" letters: the model has outline meshes (Logo Text.004 grille, .015 boot) in front of solid fill meshes
	-- (Plane.059 grille, was dark red; Plane.032 boot, was black). Fill now silver (225,228,235) Refl 0.05, outline (150,153,162) Refl 0.2.
	-- Headlights: the outer glass Plane.003 (glasss2222) was opaque black Neon -> Glass (30,34,40) Tr 0.7; Chrome1111 -> (170,176,188)
	-- Refl 0.45, steel2 -> (80,85,95); DRL Plane.007 Neon (215,232,255). Same on FloorReflection.CarReflection.
	-- DRL glow: BMW.Badges.DRL_L/R = SurfaceGui (LightInfluence 0, Brightness 4) tracing every edge of the Plane.007 mesh as 8 px strokes.
	-- StudioLights.GrilleFill: SpotLight from (-0.9, 2.6, -9.2) at the kidney grille (-0.5, 1.5, -6.7), 1.1, angle 45, range 6 (+ mirror).
	-- StudioLights.RearLow: SpotLight from (1.2, 0.9, 13.5) at the tail (0, 1.5, 6.6), 1.3, angle 55, range 14 (+ FloorReflection mirror).
	-- Walk hand: SideHand points re-fitted by raycast at y 2.6 (door, about waist height), 2.07-2.5 on the front fender;
	-- body at sideX - 2.25 - HAND_HALF, hand target 0.30 further out, elbow pole (0.6, -2, -1.5) = down and back.
	-- BMW fit points: SitHips (0, top, -5.95); SitHandL/R (+-1.3, top, -4.8); SideHand1..16 at y 2.15, z -5.8..5.45.
	-- Dummy: blank R15 from an empty HumanoidDescription, scaled so it is 5.08 studs (1.75 m) tall.
	-- Original head hidden (Transparency 1) with a classic head welded on: Part + SpecialMesh(Head, scale 1.1) + Decal face.
	dummy = { limbColor = {206, 211, 222}, legColor = {178, 184, 198}, torsoColor = {96, 98, 112}, scale = 0.9304, face = "rbxasset://textures/face.png" },
}
