-- CE_Water (LocalScript, StarterPlayerScripts) v3: the floor reads as a thin layer of standing water.
-- Footsteps: 1-2 faint ripples (thin, very transparent, lit only by the scene lights so they glint where the
-- strip / rim light hits; slightly wobbly, max ~0.5 m, gone in ~0.6 s), a tiny splash of droplets (~0.3 s)
-- and a faint darker wet spot. No glow, no neon. Tyre drip rings removed.
-- Everything is computed from the walk clip time (CE_ClipT), so held preview frames show it too.
-- Each ring = 4 curved Beams (quarter arcs) between 4 attachments with jittered radii: no uploaded textures.
local RunService = game:GetService("RunService")
local V3 = Vector3.new
local FLOOR_Y = 0.02
local KQ = 0.5523 -- cubic Bezier control distance for a quarter circle

local holder = Instance.new("Part")
holder.Name = "CE_Water"; holder.Anchored = true; holder.CanCollide = false; holder.CanQuery = false; holder.CanTouch = false
holder.Transparency = 1; holder.Size = V3(0.1, 0.1, 0.1); holder.CFrame = CFrame.new(0, -50, 0)
holder.Parent = workspace

local rings = {}
for _ = 1, 16 do
	local atts, beams = {}, {}
	for i = 1, 4 do local a = Instance.new("Attachment"); a.Parent = holder; atts[i] = a end
	for i = 1, 4 do
		local b = Instance.new("Beam")
		b.Attachment0 = atts[i]; b.Attachment1 = atts[i % 4 + 1]; b.Segments = 10; b.FaceCamera = false
		b.Color = ColorSequence.new(Color3.fromRGB(150, 158, 175))
		b.LightEmission = 0.15; b.LightInfluence = 0.8 -- mostly lit by the scene: faint glint where a light catches it
		b.Width0 = 0.04; b.Width1 = 0.04; b.Enabled = false; b.Parent = holder
		beams[i] = b
	end
	table.insert(rings, {atts = atts, beams = beams})
end

local function rnd(a, b) local x = math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - math.floor(x) end

local function setRing(r, centre, radius, alpha, seed)
	local pts, tans = {}, {}
	for i = 1, 4 do
		local ang = (i - 1) * math.pi / 2 + seed
		local rr = radius * (1 + (rnd(seed, i) - 0.5) * 0.16) -- slightly irregular
		pts[i] = centre + V3(math.cos(ang) * rr, 0, math.sin(ang) * rr)
		tans[i] = V3(-math.sin(ang), 0, math.cos(ang))
		r.atts[i].WorldCFrame = CFrame.fromMatrix(pts[i], tans[i], V3(0, 1, 0))
	end
	for i = 1, 4 do
		local b = r.beams[i]
		local c = KQ * radius
		b.CurveSize0, b.CurveSize1 = c, c
		-- soft ends and a faint highlight on the half facing the lights (+Z = rim light / strip side)
		local facing = (i == 1 or i == 2) and 0 or 0.06
		b.Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, math.min(1, alpha + 0.08 + facing)),
			NumberSequenceKeypoint.new(0.5, math.min(1, alpha + facing)),
			NumberSequenceKeypoint.new(1, math.min(1, alpha + 0.08 + facing)),
		})
		b.Enabled = true
	end
end

local drops = {}
for i = 1, 24 do
	local d = Instance.new("Part"); d.Name = "Drop"; d.Shape = Enum.PartType.Ball; d.Size = V3(0.045, 0.045, 0.045)
	d.Anchored = true; d.CanCollide = false; d.CanQuery = false; d.CanTouch = false; d.CastShadow = false
	d.Material = Enum.Material.Glass; d.Color = Color3.fromRGB(170, 178, 195); d.Transparency = 1; d.Parent = holder
	drops[i] = d
end
local spots = {}
for i = 1, 6 do
	local s = Instance.new("Part"); s.Name = "WetSpot"; s.Shape = Enum.PartType.Cylinder; s.Size = V3(0.01, 0.75, 0.55)
	s.Anchored = true; s.CanCollide = false; s.CanQuery = false; s.CanTouch = false; s.CastShadow = false
	s.Material = Enum.Material.SmoothPlastic; s.Color = Color3.fromRGB(0, 0, 0); s.Transparency = 1; s.Parent = holder
	spots[i] = s
end

local WALK_Z0, WALK_SPEED = -6.0, 3.4

RunService.RenderStepped:Connect(function()
	local usedR, usedD, usedS = 0, 0, 0
	local mode = workspace:GetAttribute("CE_Mode")
	local av = workspace:FindFirstChild("Avatar")
	local hrp = av and av:FindFirstChild("HumanoidRootPart")
	if mode == "walk" and hrp then
		local tw = workspace:GetAttribute("CE_ClipT") or 0
		for n = 0, 8 do -- foot-downs every 0.5 s of walk time
			local ts = n * 0.5
			local age = tw - ts
			if age >= 0 and age < 1.6 then
				local right = (n % 2 == 0)
				local c = V3(hrp.Position.X + (right and -0.45 or 0.45), FLOOR_Y, WALK_Z0 + WALK_SPEED * ts + 0.85)
				for k = 0, 1 do -- 1-2 faint rings
					local a = age - k * 0.14
					local life = 0.6
					if a > 0 and a < life then
						usedR += 1
						local r = rings[usedR]
						if r then
							local u = a / life
							setRing(r, c, (0.25 + 1.2 * math.sqrt(u)) * (1 - k * 0.3), 0.72 + 0.28 * u, n * 1.7 + k)
						end
					end
				end
				if age < 0.32 then -- tiny splash
					for k = 1, 6 do
						usedD += 1
						local d = drops[usedD]
						if d then
							local ang = rnd(n, k) * math.pi * 2
							local sp = 0.6 + rnd(k, n) * 0.9
							local vy = 1.6 + rnd(n + 3, k) * 1.2
							local p = c + V3(math.cos(ang) * sp * age, vy * age - 9.8 * age * age, math.sin(ang) * sp * age)
							d.Position = p
							d.Transparency = (p.Y < FLOOR_Y) and 1 or (0.35 + age * 1.8)
						end
					end
				end
				usedS += 1 -- faint darker wet spot, fading over 1.6 s
				local s = spots[usedS]
				if s then
					s.CFrame = CFrame.new(c + V3(0, 0.005, 0)) * CFrame.Angles(0, rnd(n, 9) * math.pi, math.rad(90))
					s.Transparency = 0.72 + 0.28 * (age / 1.6)
				end
			end
		end
	end
	for i = usedR + 1, #rings do for _, b in rings[i].beams do b.Enabled = false end end
	for i = usedD + 1, #drops do drops[i].Transparency = 1 end
	for i = usedS + 1, #spots do spots[i].Transparency = 1 end
end)

-- dummy reflection: visual copy of every body part, turned 180 deg about the floor's Z axis each frame
-- (matches the car reflection in workspace.FloorReflection, which is built the same way)
local MIRROR = CFrame.Angles(0, 0, math.pi)
local avatar = workspace:WaitForChild("Avatar")
local reflFolder = Instance.new("Folder"); reflFolder.Name = "CE_AvatarReflection"; reflFolder.Parent = workspace
local pairsList = {}
for _, p in avatar:GetDescendants() do
	if p:IsA("BasePart") and p.Transparency < 1 and p.Name ~= "HumanoidRootPart" then
		local c = p:Clone()
		for _, ch in c:GetChildren() do if not (ch:IsA("DataModelMesh") or ch:IsA("Decal")) then ch:Destroy() end end
		c.Anchored = true; c.CanCollide = false; c.CanQuery = false; c.CanTouch = false; c.CastShadow = false; c.Massless = true
		c.Parent = reflFolder
		table.insert(pairsList, {p, c})
	end
end
RunService.RenderStepped:Connect(function()
	for _, pr in pairsList do
		pr[2].CFrame = MIRROR * pr[1].CFrame
		pr[2].Transparency = pr[1].Transparency
	end
end)
