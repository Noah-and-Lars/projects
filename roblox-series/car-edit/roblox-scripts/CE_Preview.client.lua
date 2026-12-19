-- CE_Preview (LocalScript in StarterPlayerScripts) - synced from Studio (mirror-wipe code dropped).
-- Plays the car-edit animations on workspace.Avatar next to the active car and frames a test camera.
-- workspace attributes: CE_Car (car model name, default "TestCar"), CE_Mode ("sit" | "walk"),
-- CE_HoldAt (freeze at seconds, or nil to play), CE_Cam ("side" | "tq" | "free").
-- The car's CarRoot part holds the fit Attachments: SitHips, SitHandL, SitHandR, SideHand1..N.
-- Keyframes (editable in the Animation Editor): ServerStorage.RBX_ANIMSAVES.Avatar.HoodSit / SideWalk,
-- replicated copies in ReplicatedStorage.CarEdit.Anims.
local RunService = game:GetService("RunService")
local KSP = game:GetService("KeyframeSequenceProvider")
local RS = game:GetService("ReplicatedStorage")
local V3, CF = Vector3.new, CFrame.new
local av = workspace:WaitForChild("Avatar")
local hum = av:WaitForChild("Humanoid")
local hrp = av:WaitForChild("HumanoidRootPart")
local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
hrp.Anchored = true
local cam = workspace.CurrentCamera
cam.CameraType = Enum.CameraType.Scriptable
local STAND_Y = 2.970
local tracks = {}
for _, ks in RS:WaitForChild("CarEdit"):WaitForChild("Anims"):GetChildren() do
	local a = Instance.new("Animation")
	a.AnimationId = KSP:RegisterKeyframeSequence(ks)
	local tr = animator:LoadAnimation(a)
	tr.Priority = Enum.AnimationPriority.Action
	tr.Looped = true
	tracks[ks.Name] = tr
end
local clipFor = {sit = "HoodSit", walk = "SideWalk"}
local ikHolder = Instance.new("Part")
ikHolder.Name = "CE_IKTargets"; ikHolder.Anchored = true; ikHolder.CanCollide = false; ikHolder.CanQuery = false
ikHolder.Transparency = 1; ikHolder.Size = V3(0.1, 0.1, 0.1); ikHolder.CFrame = CF()
ikHolder.Parent = workspace
local function newAtt(n) local a = Instance.new("Attachment"); a.Name = n; a.Parent = ikHolder; return a end
local tL, tR, pL, pR = newAtt("TargetL"), newAtt("TargetR"), newAtt("PoleL"), newAtt("PoleR")
local function newIK(side, target, pole)
	local ik = Instance.new("IKControl")
	ik.Name = "IK_" .. side
	ik.Type = Enum.IKControlType.Position
	ik.ChainRoot = av:WaitForChild(side .. "UpperArm")
	ik.EndEffector = av:WaitForChild(side .. "Hand")
	ik.Target = target
	ik.Pole = pole
	ik.SmoothTime = 0
	ik.Weight = 0
	ik.Parent = hum
	return ik
end
local ikL, ikR = newIK("Left", tL, pL), newIK("Right", tR, pR)
local HAND_HALF = 0.33 -- half the hand's thickness: palm sits on the paint, not inside it
local function fit()
	local car = workspace:FindFirstChild(workspace:GetAttribute("CE_Car") or "TestCar")
	return car and car:FindFirstChild("CarRoot")
end
local function attPos(root, name) local a = root:FindFirstChild(name); return a and a.WorldPosition end
-- hand path along the driver's side, SideHand* sorted front to back
local function sidePoint(root, z)
	local pts = {}
	for _, a in root:GetChildren() do if a:IsA("Attachment") and a.Name:match("^SideHand%d+$") then table.insert(pts, a.WorldPosition) end end
	table.sort(pts, function(a, b) return a.Z < b.Z end)
	if #pts == 0 then return nil end
	if z <= pts[1].Z then return pts[1] end
	for i = 1, #pts - 1 do
		local a, b = pts[i], pts[i + 1]
		if z <= b.Z then
			local u = (z - a.Z) / (b.Z - a.Z)
			u = u * u * (3 - 2 * u) * 0.35 + u * 0.65
			return a:Lerp(b, u)
		end
	end
	return pts[#pts]
end
local current, sitOffset = nil, V3(0, -0.2, 0.35)
-- contact solver: the lowest sampled point of pelvis + legs rests exactly on the car (no hovering, no sinking in)
local SIT_PARTS = {"LowerTorso", "LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg", "LeftFoot", "RightFoot"}
local function contactGap(carModel)
	local rp = RaycastParams.new(); rp.FilterType = Enum.RaycastFilterType.Include; rp.FilterDescendantsInstances = {carModel}
	local gap = math.huge
	for _, n in SIT_PARTS do
		local p = av:FindFirstChild(n)
		if p then
			for _, lx in {-0.48, 0, 0.48} do for _, ly in {-0.48, 0, 0.48} do for _, lz in {-0.48, 0, 0.48} do
				local pt = p.CFrame:PointToWorldSpace(V3(lx * p.Size.X, ly * p.Size.Y, lz * p.Size.Z))
				local hit = workspace:Raycast(pt + V3(0, 4, 0), V3(0, -8, 0), rp)
				if hit then gap = math.min(gap, pt.Y - hit.Position.Y) end
			end end end
		end
	end
	return gap == math.huge and 0 or gap
end
local t0 = os.clock()
local WALK_Z0, WALK_Z1, WALK_SPEED = -6.0, 5.4, 3.4 -- studs/s (~1.2 m/s): about 3.4 s along the car
local WALK_HAND_OUT = 0.30 -- the block hand's corners reach past its centre when the arm angles down: keep them on the paint, not in it
 return (WALK_Z1 - WALK_Z0) / WALK_SPEED end
RunService.RenderStepped:Connect(function()
	local root = fit(); if not root then return end
	local mode = workspace:GetAttribute("CE_Mode") or "walk"
	local hold = workspace:GetAttribute("CE_HoldAt")
	if mode ~= current then
		for _, tr in tracks do tr:Stop(0) end
		local tr = tracks[clipFor[mode]]
		if tr then tr:Play(0); tr:AdjustSpeed(0) end
		current = mode; t0 = os.clock()
	end
	local t = hold or (os.clock() - t0)
	workspace:SetAttribute("CE_ClipT", (mode == "walk") and math.clamp(t, 0, walkDuration()) or t) -- walk clip time for CE_Water
	local tr = tracks[clipFor[mode]]
	if mode == "sit" then
		if tr then tr.TimePosition = t % 4 end
		local hips = attPos(root, "SitHips")
		hrp.CFrame = CF(hips + sitOffset)
		local lt = av.LowerTorso
		local dxz = V3(hips.X - lt.Position.X, 0, hips.Z - lt.Position.Z)
		local gap = contactGap(root.Parent) -- >0 floating, <0 sinking into the paint
		sitOffset += dxz * 0.5 + V3(0, -(gap - 0.02) * 0.6, 0)
		ikL.Weight, ikR.Weight = 1, 1
		tL.WorldPosition = attPos(root, "SitHandL") + V3(0, HAND_HALF, 0)
		tR.WorldPosition = attPos(root, "SitHandR") + V3(0, HAND_HALF, 0)
		pL.WorldPosition = hrp.Position + V3(-1.6, -1.2, 4) -- elbows point back and down
		pR.WorldPosition = hrp.Position + V3(1.6, -1.2, 4)
	elseif mode == "walk" then
		local dur = walkDuration()
		local tw = math.clamp(t, 0, dur)
		local z = WALK_Z0 + WALK_SPEED * tw
		if tr then tr.TimePosition = (tw * WALK_SPEED / 3.4) % 1 end
		local p = sidePoint(root, z + 0.45)
		local sideX = p and p.X or -2.4
		hrp.CFrame = CF(sideX - 2.25 - HAND_HALF, STAND_Y, z) * CFrame.Angles(0, math.pi, 0)
		local fade = math.clamp((tw - 0.05) / 0.3, 0, 1) * math.clamp((dur - tw) / 0.3, 0, 1)
		ikL.Weight, ikR.Weight = fade, 0
		if p then tL.WorldPosition = p + V3(-HAND_HALF - WALK_HAND_OUT, 0, 0) end
		pL.WorldPosition = hrp.Position + V3(0.6, -2, -1.5)
	end
	local camMode = workspace:GetAttribute("CE_Cam") or "side"
	if camMode == "free" then cam.CameraType = Enum.CameraType.Custom; return end
	if camMode == "manual" then return end -- camera is placed by hand / by the shot script
	cam.CameraType = Enum.CameraType.Scriptable
	local hp = hrp.Position
	local eye, look
	if mode == "walk" then
		local waist = 2.1 -- camera at the character's waist height, sliding alongside
		if camMode == "follow" then eye, look = V3(hp.X - 10.5, waist, hp.Z + 5.5), V3(hp.X + 0.6, waist - 0.2, hp.Z + 0.6) -- moves with the dummy
		elseif camMode == "side" then eye, look = V3(hp.X - 15, waist, hp.Z + 0.3), V3(hp.X + 1.5, waist, hp.Z + 0.3)
		else eye, look = V3(hp.X - 7.5, waist, hp.Z + 10), V3(hp.X + 1.2, waist, hp.Z - 0.5) end
	else
		if camMode == "side" then eye, look = V3(hp.X - 14, 2.9, hp.Z - 0.8), V3(hp.X, 2.5, hp.Z - 0.8)
		else eye, look = V3(hp.X - 7, 3.4, hp.Z - 11), V3(hp.X, 2.5, hp.Z - 0.3) end
	end
	cam.FieldOfView = 50
	cam.CFrame = CFrame.lookAt(eye, look)
end)
