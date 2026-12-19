-- CE_Shots (LocalScript, StarterPlayerScripts): the edit's camera moves as a timeline of shots (v2).
-- Turn on with workspace attribute CE_ShotsOn = true. CE_ShotT = number holds that moment (for previews);
-- leave it nil to play from 0. Drives CE_Preview through CE_Mode / CE_HoldAt / CE_Cam = "manual".
-- Start times are placeholders: snap each to a beat of "Play Date" (slowed + reverb) later (see CUT-LIST.md).
-- Car: centred at the origin, nose toward -Z, driver's side -X. 1 stud = 0.345 m.
-- The overhead light strips are only visible in shot 15 (the one deliberate wide); elsewhere they still light but stay out of frame.
local RunService = game:GetService("RunService")
local Lighting = game:GetService("Lighting")
local V3 = Vector3.new
local cam = workspace.CurrentCamera

local function ease(u) local s = u * u * (3 - 2 * u); return u * 0.6 + s * 0.4 end -- mostly linear slide, soft ends
local function slide(e0, e1, l0, l1, fov, close)
	return function(u) local k = ease(u); return e0:Lerp(e1, k), l0:Lerp(l1 or l0, k), fov or 45, close end
end

local WALK_START = 5.0 -- walk clip runs 0 -> 3.35 s during shots 7-9
local SHOTS = {
	-- { start, mode, cam, pull (eye pushed back from the look point), showStrip }
	{ 0.0, "sit", slide(V3(-5.5, 0.75, -11.5), V3(-3, 0.75, -12), V3(0, 1.8, -4.2), nil, 42), 1.45 },          -- 1 OPEN low hero: car + dummy on the hood
	{ 1.2, "sit", slide(V3(-9, 0.8, -0.5), V3(-9, 0.8, 3.5), V3(-1, 1.1, 0), V3(-1, 1.1, 4)), 1.0 },              -- 2 low side slide (door to rear wheel)
	{ 2.0, "sit", slide(V3(-5.5, 6.2, -9.5), V3(-2, 6.2, -9.8), V3(0, 2, -3)), 1.75 },                              -- 3 high slide over the hood
	{ 2.8, "sit", slide(V3(-7.5, 3.0, -12.5), V3(-4.5, 3.0, -13), V3(0, 2.6, -5.9), nil, 45, true), 1.0 },       -- 4 dummy on the hood, chest height
	{ 3.8, "sit", slide(V3(6, 1.5, 11.5), V3(3, 1.5, 12), V3(0, 1.4, 3.5), nil, 45), 1.5 },                         -- 5 rear three-quarter, rim light
	{ 4.5, "sit", slide(V3(-6.2, 1.1, -6.2), V3(-6.2, 1.1, -2.2), V3(-2.3, 1.0, -3.85), nil, 40, true), 1.0 },   -- 6 front wheel close slide (keep)
	{ 5.0, "walk", "follow" },                                                                                     -- 7 WALK: waist-height follow, hand on paint in view
	{ 6.4, "walk", "followLow" },                                                                                  -- 8 walk, low follow (ripples)
	{ 7.4, "walk", "handSlide" },                                                                                  -- 9 waist-height slide on the hand
	{ 8.2, "walk", slide(V3(-3.5, 8.5, -3), V3(3.5, 8.5, -3), V3(0, 2, 0)), 1.55 },                                 -- 10 top-down crane (keep)
	{ 9.0, "sit", slide(V3(-11, 2.0, -7), V3(-11, 2.0, 1.5), V3(0, 1.6, -4.5), V3(0, 1.6, 3)), 1.0 },             -- 11 three-quarter profile slide
	{ 10.0, "sit", slide(V3(3.6, 1.65, 12.6), V3(2.7, 1.6, 10.6), V3(1.45, 1.6, 6.6), nil, 45, true), 1.0 },      -- 12 the one push-in: tail light (keep)
	{ 10.6, "sit", slide(V3(5.5, 2.4, -11), V3(2.2, 2.4, -11.6), V3(0, 2.3, -5.8)), 1.5 },                          -- 13 sit from the passenger side
	{ 11.6, "sit", slide(V3(-4, 0.7, 10.5), V3(-1, 0.7, 11), V3(0, 1.3, 5), nil, 45), 1.3 },                        -- 14 rear low slide
	{ 12.4, "sit", slide(V3(-12, 3.2, -16), V3(-8.5, 3.2, -18), V3(0, 4.2, -1.5), nil, 55), 1.25, true },               -- 15 THE wide: strips + reflection
	{ 13.4, "sit", slide(V3(-4.5, 4.0, -10.5), V3(-3, 4.0, -11), V3(0, 3.7, -6.2), nil, 40, true), 1.0 },        -- 16 dummy head and shoulders (keep)
	{ 14.6, "sit", slide(V3(-5.5, 0.75, -11.5), V3(-3, 0.75, -12), V3(0, 1.8, -4.2), nil, 42), 1.45 },          -- 17 END = opening shot (loop)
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
local lightsFolder = workspace:WaitForChild("StudioLights")
for _, p in lightsFolder:GetChildren() do if p.Name:match("^OverheadStrip") then table.insert(strips, p) end end

local t0 = os.clock()
local dof = Lighting:FindFirstChild("CloseDOF")
RunService:BindToRenderStep("CE_Shots", Enum.RenderPriority.Camera.Value + 1, function()
	if not workspace:GetAttribute("CE_ShotsOn") then return end
	local hold = workspace:GetAttribute("CE_ShotT")
	local t = hold or ((os.clock() - t0) % TOTAL)
	workspace:SetAttribute("CE_EditT", t)
	local s, idx, u = shotAt(t)
	workspace:SetAttribute("CE_Mode", s[2])
	workspace:SetAttribute("CE_Cam", "manual")
	workspace:SetAttribute("CE_ShotIndex", idx)
	if s[2] == "walk" then workspace:SetAttribute("CE_HoldAt", math.clamp(t - WALK_START, 0, 3.35))
	else workspace:SetAttribute("CE_HoldAt", t % 4) end
	for _, p in strips do p.Transparency = s[5] and 0 or 1 end -- lights keep shining either way
	local eye, look, fov, close
	if type(s[3]) == "function" then
		eye, look, fov, close = s[3](u)
		eye = look + (eye - look) * (s[4] or 1)
	else
		local av = workspace:FindFirstChild("Avatar"); local hrp = av and av:FindFirstChild("HumanoidRootPart")
		if not hrp then return end
		local hp, hand = hrp.Position, av.LeftHand.Position
		if s[3] == "follow" then -- ahead and outside: body and the hand on the paint both in frame
			eye, look, fov = V3(hp.X - 7.5, 2.1, hp.Z + 7), V3((hp.X + hand.X) / 2 + 0.3, 2.0, hp.Z + 0.3), 45
		elseif s[3] == "followLow" then
			eye, look, fov = V3(hp.X - 8, 0.8, hp.Z + 3), V3(hp.X + 1, 1.2, hp.Z + 0.4), 50
		else -- handSlide: waist height, close, the palm on the paint clearly in shot
			eye, look, fov, close = V3(hand.X - 3.0, hand.Y + 1.9, hand.Z + 7.0 - u * 0.5), hand + V3(0.6, -0.3, -0.8), 30, true
		end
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


