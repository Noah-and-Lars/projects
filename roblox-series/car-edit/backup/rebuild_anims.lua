-- Paste into Studio's command bar (or run as a plugin script) with anims.lua's table available as `P`
-- (e.g. paste anims.lua into a ModuleScript named CarEditAnimsData in ReplicatedStorage first).
-- Rebuilds the KeyframeSequences in ServerStorage.RBX_ANIMSAVES.Avatar (Animation Editor) and
-- ReplicatedStorage.CarEdit.Anims (used by CE_Preview).
local P = require(game:GetService("ReplicatedStorage"):WaitForChild("CarEditAnimsData"))
local rad = math.rad
local tree = {HumanoidRootPart = {LowerTorso = {UpperTorso = {Head = {}, LeftUpperArm = {LeftLowerArm = {LeftHand = {}}}, RightUpperArm = {RightLowerArm = {RightHand = {}}}},
	LeftUpperLeg = {LeftLowerLeg = {LeftFoot = {}}}, RightUpperLeg = {RightLowerLeg = {RightFoot = {}}}}}}
local function toCF(v) return CFrame.new(v[1], v[2], v[3]) * CFrame.Angles(rad(v[4]), rad(v[5]), rad(v[6])) end
local SS, RS = game:GetService("ServerStorage"), game:GetService("ReplicatedStorage")
local saves = SS:FindFirstChild("RBX_ANIMSAVES") or Instance.new("Folder", SS); saves.Name = "RBX_ANIMSAVES"
local avf = saves:FindFirstChild("Avatar") or Instance.new("ObjectValue", saves); avf.Name = "Avatar"; avf.Value = workspace:FindFirstChild("Avatar")
local ce = RS:FindFirstChild("CarEdit") or Instance.new("Folder", RS); ce.Name = "CarEdit"
local anims = ce:FindFirstChild("Anims") or Instance.new("Folder", ce); anims.Name = "Anims"
for name, data in P do
	local ks = Instance.new("KeyframeSequence"); ks.Name = name; ks.Loop = data.loop; ks.Priority = Enum.AnimationPriority.Action
	for _, k in data.keyframes do
		local kf = Instance.new("Keyframe"); kf.Time = k.t
		local function build(parent, sub)
			for pname, children in sub do
				local p = Instance.new("Pose"); p.Name = pname
				p.CFrame = k.poses[pname] and toCF(k.poses[pname]) or CFrame.new()
				p.Weight = (pname == "HumanoidRootPart") and 0 or 1
				p.EasingStyle = Enum.PoseEasingStyle.Cubic; p.EasingDirection = Enum.PoseEasingDirection.InOut
				p.Parent = parent
				build(p, children)
			end
		end
		build(kf, tree)
		kf.Parent = ks
	end
	for _, folder in {avf, anims} do local o = folder:FindFirstChild(name); if o then o:Destroy() end; ks:Clone().Parent = folder end
end
print("Car edit animations rebuilt")
