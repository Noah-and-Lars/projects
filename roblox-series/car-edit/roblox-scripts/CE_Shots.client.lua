-- CE_Shots (LocalScript, StarterPlayerScripts): the edit's camera moves as a timeline of shots (v3: 18 shots with badge inserts).
-- Turn on with workspace attribute CE_ShotsOn = true. CE_ShotT = number holds that moment (for previews);
-- leave it nil to play from 0. Drives CE_Preview through CE_Mode / CE_HoldAt / CE_Cam = "manual".
-- Start times are placeholders: snap each to a beat of "Play Date" (slowed + reverb) later (see CUT-LIST.md).
-- Car: centred at the origin, nose toward -Z, driver's side -X. 1 stud = 0.345 m.
-- The overhead light strips are only visible in shot 15 (the one deliberate wide); elsewhere they still light but stay out of frame.
local RunService = game:GetService("RunService")
local Lighting = game:GetService("Lighting")
local V3 = Vector3.new
local cam = workspace.CurrentCamera
local function ease(u) local s = u * u * (3 - 2 * u); return u * 0.6 + s * 0.4 end
local function slide(e0, e1, l0, l1, fov, close)
	return function(u) local k = ease(u); return e0:Lerp(e1, k), l0:Lerp(l1 or l0, k), fov or 45, close end
end
local WALK_START = 5.0 -- badge shots 2 and 5 also use "walk" (held at clip time 0, dummy beside the nose) so the sitting legs don't cover the roundel / grille badge
local SHOTS = {
	-- start, mode, camera (slide(eye0, eye1, look0, look1, fov, close) or a follow name), pull, overhead strips visible
	{ 0.0, "sit", slide(V3(-5.5, 0.75, -11.5), V3(-3, 0.75, -12), V3(0, 1.8, -4.2), nil, 42), 1.45 },              -- 1 low hood hero (loop start)
	{ 1.2, "walk", slide(V3(-0.9, 3.0, -8.0), V3(0.6, 3.0, -8.1), V3(0, 2.02, -6.65), nil, 16, true), 1.0 },       -- 2 BADGE: hood roundel
	{ 1.8, "sit", slide(V3(-5.5, 6.2, -9.5), V3(-2, 6.2, -9.8), V3(0, 2, -3)), 1.75 },                             -- 3 high three-quarter
	{ 2.6, "sit", slide(V3(-7.5, 3.0, -12.5), V3(-4.5, 3.0, -13), V3(0, 2.6, -5.9), nil, 45, true), 1.0 },        -- 4 dummy close
	{ 3.5, "walk", slide(V3(-1.3, 1.62, -10.0), V3(-0.1, 1.62, -10.1), V3(-0.62, 1.5, -6.71), nil, 24, true), 1.0 }, -- 5 BADGE: grille M4 CSL
	{ 4.1, "sit", slide(V3(-4.3, 1.15, -3.7), V3(-4.3, 1.15, -5.1), V3(-2.6, 0.99, -4.39), nil, 16, true), 1.0 }, -- 6 BADGE: wheel cap + caliper
	{ 5.0, "walk", "follow" },                                                                                          -- 7 walk follow
	{ 6.3, "walk", "followLow" },                                                                                       -- 8 walk, hip height
	{ 7.4, "walk", "followBack" },                                                                                      -- 9 walk from behind, along the car
	{ 8.2, "walk", slide(V3(-3.5, 8.5, -3), V3(3.5, 8.5, -3), V3(0, 2, 0)), 1.55 },                                -- 10 top-down
	{ 9.0, "sit", slide(V3(-11, 2.0, -7), V3(-11, 2.0, 1.5), V3(0, 1.6, -4.5), V3(0, 1.6, 3)), 1.0 },              -- 11 side profile slide
	{ 10.0, "sit", slide(V3(3.6, 1.65, 12.6), V3(2.7, 1.6, 10.6), V3(1.45, 1.6, 6.6), nil, 45, true), 1.0 },      -- 12 tail light
	{ 10.6, "sit", slide(V3(1.6, 2.9, 9.0), V3(0.4, 2.9, 9.05), V3(1.02, 2.67, 6.63), nil, 22, true), 1.0 },      -- 13 BADGE: boot roundel + M4 CSL
	{ 11.3, "sit", slide(V3(-4, 0.7, 10.5), V3(-1, 0.7, 11), V3(0, 1.3, 5), nil, 45), 1.3 },                       -- 14 rear low (diffuser)
	{ 12.1, "sit", slide(V3(-12, 3.2, -16), V3(-8.5, 3.2, -18), V3(0, 4.2, -1.5), nil, 55), 1.25, true },          -- 15 THE wide (strips)
	{ 13.2, "sit", slide(V3(-3.4, 2.15, -9.4), V3(-2.0, 2.15, -9.6), V3(-1.85, 1.95, -6.15), nil, 36, true), 1.0 }, -- 16 headlight DRL
	{ 13.8, "sit", slide(V3(-4.5, 4.0, -10.5), V3(-3, 4.0, -11), V3(0, 3.7, -6.2), nil, 40, true), 1.0 },         -- 17 dummy head and shoulders
	{ 14.6, "sit", slide(V3(-5.5, 0.75, -11.5), V3(-3, 0.75, -12), V3(0, 1.8, -4.2), nil, 42), 1.45 },             -- 18 = shot 1 (loop)
}
local TOTAL = 16.0
local function shotAt(t)
	local i = 1
	for k = 1, #SHOTS do if t >= SHOTS[k][1] then i = k end end
	local s = SHOTS[i]
	local endT = SHOTS[i + 1] and SHOTS[i + 1][1] or TOTAL
	return s, i, math.clamp((t - s[1]) / (endT - s[1]), 0, 1)
end
local strips = {}
for _, p in workspace:WaitForChild("StudioLights"):GetChildren() do if p.Name:match("^OverheadStrip") then table.insert(strips, p) end end
local t0 = os.clock()
local dof = Lighting:FindFirstChild("CloseDOF")
RunService:BindToRenderStep("CE_Shots", Enum.RenderPriority.Camera.Value + 1, function()
	if not workspace:GetAttribute("CE_ShotsOn") then return end
	local hold = workspace:GetAttribute("CE_ShotT")
	local t = hold or ((os.clock() - t0) % TOTAL)
	workspace:SetAttribute("CE_EditT", t)
	local s, idx, u = shotAt(t)
	for _, p in strips do p.Transparency = s[5] and 0 or 1 end
	workspace:SetAttribute("CE_Mode", s[2])
	workspace:SetAttribute("CE_Cam", "manual")
	workspace:SetAttribute("CE_ShotIndex", idx)
	if s[2] == "walk" then workspace:SetAttribute("CE_HoldAt", math.clamp(t - WALK_START, 0, 3.35))
	else workspace:SetAttribute("CE_HoldAt", t % 4) end
	local eye, look, fov, close
	if type(s[3]) == "function" then
		eye, look, fov, close = s[3](u)
		eye = look + (eye - look) * (s[4] or 1)
	else
		local av = workspace:FindFirstChild("Avatar"); local hrp = av and av:FindFirstChild("HumanoidRootPart")
		if not hrp then return end
		local hp, hand = hrp.Position, av.LeftHand.Position
		if s[3] == "follow" then eye, look, fov = V3(hp.X - 7.5, 2.1, hp.Z + 7), V3((hp.X + hand.X) / 2 + 0.3, 2.0, hp.Z + 0.3), 45
		elseif s[3] == "followLow" then eye, look, fov = V3(hp.X - 9.5, 1.7, hp.Z + 4.5), V3(hp.X + 1.2, 2.1, hp.Z + 0.3), 42
		else eye, look, fov = V3(hp.X - 6.5, 2.7, hp.Z - 6.5 - u * 0.4), V3(hp.X + 1.4, 2.2, hp.Z + 1.2), 42 end -- followBack (the hand close-up was dropped: the block hand fills the frame)
	end
	cam.CameraType = Enum.CameraType.Scriptable
	cam.FieldOfView = fov
	cam.CFrame = CFrame.lookAt(eye, look)
	if dof then
		dof.Enabled = close == true
		dof.FocusDistance = (look - eye).Magnitude
		dof.InFocusRadius = 3
		dof.FarIntensity = 0.45
		dof.NearIntensity = 0.25
	end
end)
