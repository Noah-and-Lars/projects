"""Detail on the launcher walls and deck that the engine close-ups (shots 1-7) look past.

The person's note: the walls behind and below the engines were flat grey. scene.build_pad now gives
the plate panel seams, bolts, rust runs, soot, drips and a keep-clear line (mat_launcher), worn
paint on the trim, pipes and rails (mat_worn), and a round ring main. This adds, in front of them:
  - conduits with clamps and junction boxes up the booster support posts, and hazard bands at their
    feet and the tail service masts' feet;
  - hazard stripes along the deck's south and west top edges;
  - flanges and green marker bands on the ring main and its feeds;
  - stencilled words (made-up pad markings, no real logos or insignia): post numbers, "NO STEP",
    "DANGER / HIGH PRESSURE", zone and water-cannon numbers, the masts' numbers.
Everything is ordinary geometry and shows in every shot; nothing is simulated or animated.
"""
import bpy, math
from mathutils import Vector


def _mat_hazard(S):
    """Yellow and black diagonal stripes, worn, dirty and sooty."""
    m, nt, out = S.node_mat("PadHazard")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    pos = nt.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    t = S.mth(nt, "DIVIDE", S.mth(nt, "ADD", S.mth(nt, "ADD", sep.outputs["X"], sep.outputs["Y"]), sep.outputs["Z"]), 0.42)
    stripe = S.mth(nt, "GREATER_THAN", S.mth(nt, "FRACT", t), 0.5)
    yellow = nt.nodes.new("ShaderNodeMix"); yellow.data_type = "RGBA"
    nt.links.new(stripe, yellow.inputs["Factor"])
    yellow.inputs["A"].default_value = (0.55, 0.40, 0.04, 1); yellow.inputs["B"].default_value = (0.025, 0.025, 0.025, 1)
    dirt = S.map_range(nt, S.noise(nt, pos, 2.2, 5, 0.65).outputs[0], 0.35, 0.7, 0.35, 1.0)
    dirt = S.mth(nt, "MULTIPLY", dirt, S.map_range(nt, sep.outputs["Z"], S.DECK_Z, S.DECK_Z + 1.2, 0.55, 1.0))
    col = nt.nodes.new("ShaderNodeVectorMath"); col.operation = "SCALE"
    nt.links.new(yellow.outputs["Result"], col.inputs[0]); nt.links.new(dirt, col.inputs["Scale"])
    nt.links.new(col.outputs[0], b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, dirt, 0.35, 1.0, 0.75, 0.5), b.inputs["Roughness"])
    nt.links.new(S.bump(nt, S.noise(nt, pos, 30.0, 3, 0.5).outputs[0], 0.2, 0.01), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def _mat_stencil(S, name, color):
    """Stencilled paint, worn through in places (where it is gone the wall shows)."""
    m, nt, out = S.node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = 0.7
    pos = nt.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    wear = S.map_range(nt, S.noise(nt, pos, 9.0, 4, 0.6).outputs[0], 0.33, 0.40)
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(wear, mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(b.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m


def _text(name, body, size, loc, facing, mat):
    """Flat painted letters on a wall. facing: the way the wall faces ("-y" or "-x")."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.space_character = 1.15
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (math.pi / 2, 0.0, 0.0) if facing == "-y" else (math.pi / 2, 0.0, -math.pi / 2)
    cu.materials.append(mat)
    o.visible_shadow = False
    return o


def build(S):
    z1, lift = S.DECK_Z, S.LIFT
    haz, cond, mark = S.Kit(), S.Kit(), S.Kit()
    dark = bpy.data.materials["LauncherDark"]
    white = _mat_stencil(S, "StencilWhite", (0.72, 0.71, 0.66))
    yellow = _mat_stencil(S, "StencilYellow", (0.58, 0.44, 0.06))
    black = _mat_stencil(S, "StencilBlack", (0.02, 0.02, 0.02))
    objs = []

    # booster support posts: hazard band above the foot flange, two conduits with clamps and a
    # junction box up the face the cameras see (-y), the post's number stencilled on it
    n = 0
    for sx in (-1, 1):
        for bx in (5.3, 9.3):
            for py in (-2.1, 2.1):
                n += 1
                cx, fy = sx * bx, py - 0.45                            # post centre x, its -y face
                za, zb = z1 + 0.55, z1 + 1.05
                haz.box((cx - 0.462, fy - 0.012, za), (cx + 0.462, fy, zb))
                haz.box((cx - 0.462, py + 0.45, za), (cx + 0.462, py + 0.462, zb))
                haz.box((cx - 0.462, fy, za), (cx - 0.45, py + 0.45, zb))
                haz.box((cx + 0.45, fy, za), (cx + 0.462, py + 0.45, zb))
                top = z1 + lift + 1.55
                cond.pipe((cx - 0.25, fy - 0.07, za), (cx - 0.25, fy - 0.07, top), 0.045, 12)
                cond.pipe((cx + 0.22, fy - 0.06, za), (cx + 0.22, fy - 0.06, z1 + 1.7), 0.032, 12)
                cond.box((cx + 0.04, fy - 0.17, z1 + 1.7), (cx + 0.40, fy, z1 + 2.12))         # junction box
                for zz in (z1 + 1.25, z1 + 2.0, z1 + 2.75, z1 + 3.5):
                    cond.box((cx - 0.32, fy - 0.125, zz), (cx - 0.18, fy, zz + 0.05))          # clamps
                objs.append(_text(f"PadStencilPost{n}", f"B-{n}", 0.2, (cx + 0.12, fy - 0.004, z1 + 2.85), "-y", white))

    # tail service masts: hazard band at the foot, a DANGER plate, NO STEP, the mast's number
    for i, sx in enumerate((-1, 1)):
        cx = sx * 3.4
        haz.box((cx - 1.4, 6.988, z1), (cx + 1.4, 7.0, z1 + 0.5))
        cond.box((cx - 0.33, 6.83, z1 + 2.7), (cx + 0.30, 6.845, z1 + 3.25))                    # plate
        objs.append(_text(f"PadStencilDanger{i}", "DANGER", 0.15, (cx - 0.015, 6.826, z1 + 3.07), "-y", black))
        objs.append(_text(f"PadStencilPressure{i}", "HIGH PRESSURE", 0.065, (cx - 0.015, 6.826, z1 + 2.86), "-y", black))
        objs.append(_text(f"PadStencilMast{i}", f"T-{i + 1}", 0.45, (cx - 0.05, 6.996, z1 + 4.05), "-y", white))
        objs.append(_text(f"PadStencilStep{i}", "NO STEP", 0.13, (cx + 0.05, 6.996, z1 + 0.85), "-y", yellow))

    # the deck's top edges (the dark band under the handrail) on the two sides cameras see
    x0, x1, y0, y1 = -S.ML_X - 0.35, S.ML_X + 0.35, S.ML_Y0 - 0.35, S.ML_Y1
    haz.box((x0, y0 - 0.008, z1 - 0.33), (x1, y0, z1 - 0.02))
    haz.box((x0 - 0.008, y0, z1 - 0.33), (x0, y1, z1 - 0.02))
    # stencils on the south side above the cable trays: zones and the water cannons
    for x, word in ((-18.0, "RB-5  WATER"), (-10.0, "ZONE 2"), (-2.0, "NO STEP"), (6.0, "ZONE 3"), (14.0, "RB-6  WATER")):
        objs.append(_text(f"PadStencilSouth{x:+.0f}", word, 0.26, (x, S.ML_Y0 - 0.004, z1 - 0.62), "-y", white))

    # ring main and feeds: flanges every 3 m, green marker bands with a white stencil
    ring = ((-S.HOLE_X - 2.6, -S.HOLE_Y - 2.6), (S.HOLE_X + 2.6, -S.HOLE_Y - 2.6),
            (S.HOLE_X + 2.6, S.HOLE_Y + 2.6), (-S.HOLE_X - 2.6, S.HOLE_Y + 2.6))
    zr = z1 + 0.55
    for k in range(4):
        a, b = Vector((*ring[k], zr)), Vector((*ring[(k + 1) % 4], zr))
        d = (b - a).normalized(); length = (b - a).length
        for s in [1.0 + 3.0 * j for j in range(int((length - 1.5) / 3.0) + 1)]:
            p = a + d * s
            cond.pipe(p - d * 0.07, p + d * 0.07, 0.56, 24)
        for s in (length * 0.36, length * 0.69):
            p = a + d * s
            mark.pipe(p - d * 0.22, p + d * 0.22, 0.458, 24)
    for (x, y) in S.RAINBIRDS:
        rx = max(-S.HOLE_X - 2.6, min(S.HOLE_X + 2.6, x)); ry = max(-S.HOLE_Y - 2.6, min(S.HOLE_Y + 2.6, y))
        a, b = Vector((x, y, z1 + 0.5)), Vector((rx, ry, z1 + 0.5))
        if (b - a).length < 1.0:
            continue
        d = (b - a).normalized()
        p = a + (b - a) * 0.5
        cond.pipe(p - d * 0.06, p + d * 0.06, 0.38, 20)
        mark.pipe(a + (b - a) * 0.3 - d * 0.16, a + (b - a) * 0.3 + d * 0.16, 0.308, 20)

    green = S.mat_worn("PadMarkerGreen", (0.05, 0.22, 0.09), rough=0.55, dirt=0.3)
    objs += [haz.finish("PadHazard", _mat_hazard(S)), cond.finish("PadConduits", dark),
             mark.finish("PadMarkers", green)]
    for o in objs:
        o.visible_shadow = o.type == "MESH"
    return objs
