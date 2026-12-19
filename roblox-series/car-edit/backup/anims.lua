-- Car edit animation backup: KeyframeSequences as plain data (exported from Studio).
-- Each pose = {posX, posY, posZ, rotXdeg, rotYdeg, rotZdeg} = the Motor6D transform (XYZ Euler, degrees).
-- Rebuild with rebuild_anims.lua (same folder). The mirror wipe was dropped by the person.
local P = {}
local function walk(t, h, lf, lll, lul, lt, rf, rul_, rll, rua, ruln, ut)
	return { t = t, poses = {
		Head = {0, 0, 0, -12, 22, 0}, LeftHand = {0, 0, 0, 0, 0, 0}, RightHand = {0, 0, 0, 0, 0, 0},
		LeftLowerArm = {0, 0, 0, 25, 0, 0}, LeftUpperArm = {0, 0, 0, 10, 0, -18}, RightLowerArm = {0, 0, 0, 14, 0, 0},
		LeftFoot = lf, LeftLowerLeg = lll, LeftUpperLeg = lul, LowerTorso = lt,
		RightFoot = rf, RightLowerLeg = rll, RightUpperArm = rua, RightUpperLeg = ruln, UpperTorso = ut,
	} }
end
local sitBase = {
	Head = {0, 0, 0, -7, 14, 4}, LeftFoot = {0, 0, 0, -2, 0, 0}, LeftHand = {0, 0, 0, 0, 0, 0}, LeftLowerArm = {0, 0, 0, 2, 0, 0},
	LeftLowerLeg = {0, 0, 0, -31, 0, 0}, LeftUpperArm = {0, 0, 0, -40, 0, -10}, LeftUpperLeg = {0, 0, 0, 45, -3, -6},
	LowerTorso = {0, 0, 0, 18, 0, 0}, RightFoot = {0, 0, 0, 4, 0, 0}, RightHand = {0, 0, 0, 0, 0, 0}, RightLowerArm = {0, 0, 0, 2, 0, 0},
	RightLowerLeg = {0, 0, 0, -39, 0, 0}, RightUpperArm = {0, 0, 0, -40, 0, 10}, RightUpperLeg = {0, 0, 0, 43, 5, 6}, UpperTorso = {0, 0, 0, -3, 0, 0},
}
local sitBreathe = table.clone(sitBase)
sitBreathe.Head = {0, 0, 0, -5, 17, 4}; sitBreathe.UpperTorso = {0, 0, 0, -5, 0, 0}
sitBreathe.LeftLowerLeg = {0, 0, 0, -33, 0, 0}; sitBreathe.RightLowerLeg = {0, 0, 0, -37, 0, 0}

P.HoodSit = { loop = true, keyframes = {
	{ t = 0, poses = sitBase }, { t = 2, poses = sitBreathe }, { t = 4, poses = sitBase },
} }
P.SideWalk = { loop = true, keyframes = {
	walk(0, nil, {0,0,0,18,0,0}, {0,0,0,-22,0,0}, {0,0,0,-18,0,0}, {0,-0.07,0,0,4,0}, {0,0,0,-8,0,0}, nil, {0,0,0,-4,0,0}, {0,0,0,-18,0,6}, {0,0,0,26,0,0}, {0,0,0,-3,-7,0}),
	walk(0.25, nil, {0,0,0,-6,0,0}, {0,0,0,-58,0,0}, {0,0,0,22,0,0}, {0,0.06,0,0,0,0}, {0,0,0,4,0,0}, nil, {0,0,0,-5,0,0}, {0,0,0,0,0,6}, {0,0,0,-2,0,0}, {0,0,0,-3,0,0}),
	walk(0.5, nil, {0,0,0,-8,0,0}, {0,0,0,-4,0,0}, {0,0,0,26,0,0}, {0,-0.07,0,0,-4,0}, {0,0,0,18,0,0}, nil, {0,0,0,-22,0,0}, {0,0,0,16,0,6}, {0,0,0,-18,0,0}, {0,0,0,-3,7,0}),
	walk(0.75, nil, {0,0,0,4,0,0}, {0,0,0,-5,0,0}, {0,0,0,-2,0,0}, {0,0.06,0,0,0,0}, {0,0,0,-6,0,0}, nil, {0,0,0,-58,0,0}, {0,0,0,0,0,6}, {0,0,0,22,0,0}, {0,0,0,-3,0,0}),
	walk(1, nil, {0,0,0,18,0,0}, {0,0,0,-22,0,0}, {0,0,0,-18,0,0}, {0,-0.07,0,0,4,0}, {0,0,0,-8,0,0}, nil, {0,0,0,-4,0,0}, {0,0,0,-18,0,6}, {0,0,0,26,0,0}, {0,0,0,-3,-7,0}),
} }
return P
