"""The exhaust pit in detail, for the wait (shot 8), which looks straight down the exhaust hole.

Seen from there the pit was flat grey and flat black. This adds, in front of the plain surfaces:
  - refractory concrete liners on the hole's four walls and the trench's two long walls: panel
    seams, chipped edges, soot streaks running down, a burn gradient near the plumes, rows of bolts
    with rust running down from them, and thin streams of deluge water sheeting down;
  - steel plates over the flame deflector's two slopes: rivet rows, scorched and heat-tinted steel,
    blistered paint further out, shiny wet patches, and hot spots flickering where the flames land;
  - the trench floor: wet concrete with puddles, a drain grate in each side gutter, scattered debris;
  - light and air: four flickering blue-white lights standing in for the plumes' light on the walls,
    two orange ones at the hot spots, a few sparks thrown out along the slopes, faint steam wisps
    rising through the beams, and a haze that thickens with depth, so the hole reads as deep.

Everything here is shown only in shots with "pit": True (the wait's hole view) and hidden in every
other frame, so frames already rendered elsewhere do not change. Nothing is simulated.
"""
import bpy, bmesh, math, os, random
from mathutils import Vector

SLOPE_H, SLOPE_W, SLOPE_D = 6.2, 14.0, 8.5     # the deflector wedge in scene.build_pad: ridge height,
                                               # half width (x) and half length (y)
TRENCH_Y = 9.2                                 # inner faces of the trench walls
N_SPARKS = 36
SPARK_LIFE = 0.7                               # s


def _xyz(nt, sock):
    s = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(sock, s.inputs[0])
    return s


def _comb(nt, a, b, c=0.0):
    n = nt.nodes.new("ShaderNodeCombineXYZ")
    for i, v in enumerate((a, b, c)):
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _mix(nt, fac, a, b):
    m = nt.nodes.new("ShaderNodeMix"); m.data_type = "RGBA"
    for sock, v in ((m.inputs["Factor"], fac), (m.inputs["A"], a), (m.inputs["B"], b)):
        if isinstance(v, tuple):
            sock.default_value = (*v, 1) if len(v) == 3 else v
        elif isinstance(v, (int, float)):
            sock.default_value = v
        else:
            nt.links.new(v, sock)
    return m.outputs["Result"]


def _plume_dist(S, nt, sep, engines):
    """Horizontal distance to the nearest plume's axis."""
    d = None
    for ex, ey in engines:
        dx = S.mth(nt, "SUBTRACT", sep.outputs["X"], ex); dy = S.mth(nt, "SUBTRACT", sep.outputs["Y"], ey)
        di = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", dx, dx), S.mth(nt, "MULTIPLY", dy, dy)))
        d = di if d is None else S.mth(nt, "MINIMUM", d, di)
    return d


def _seams(S, nt, u, v, pu, pv, width):
    """Lines on a grid of panels pu x pv (every other row shifted half a panel): 1 on a seam."""
    row = S.mth(nt, "FLOOR", S.mth(nt, "DIVIDE", v, pv))
    us = S.mth(nt, "ADD", u, S.mth(nt, "MULTIPLY", S.mth(nt, "MODULO", row, 2.0), pu / 2))
    fu = S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", us, pu)), 0.5))
    fv = S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", v, pv)), 0.5))
    seam = S.mth(nt, "MAXIMUM", S.mth(nt, "GREATER_THAN", fu, 0.5 - width / pu), S.mth(nt, "GREATER_THAN", fv, 0.5 - width / pv))
    near = S.mth(nt, "MAXIMUM", S.mth(nt, "GREATER_THAN", fu, 0.5 - 0.22 / pu), S.mth(nt, "GREATER_THAN", fv, 0.5 - 0.22 / pv))
    return seam, near, us


def _dots(S, nt, u, v, pitch, off, spacing, r):
    """Bolt heads in a row `off` either side of each seam line u = k * pitch, `spacing` apart along v."""
    fu = S.mth(nt, "MULTIPLY", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", u, pitch)), pitch)
    du = S.mth(nt, "MINIMUM", S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", fu, off)),
               S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", fu, pitch - off)))
    dv = S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", v, spacing)), 0.5), spacing)
    d = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", du, du), S.mth(nt, "MULTIPLY", dv, dv)))
    return S.map_range(nt, d, r, r * 0.55)          # 1 on the head, soft rim


def _time(nt):
    v = nt.nodes.new("ShaderNodeValue"); v.name = "PitTime"; v.outputs[0].default_value = 0.0
    return v.outputs[0]


def mat_wall(S, engines):
    """Refractory concrete panels on the walls of the hole and the trench."""
    m, nt, out = S.node_mat("PitWall")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    sep = _xyz(nt, pos); nrm = _xyz(nt, geo.outputs["Normal"])
    tm = _time(nt)
    z = sep.outputs["Z"]
    # the coordinate along the wall (walls face x or y)
    h = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", sep.outputs["X"], S.mth(nt, "ABSOLUTE", nrm.outputs["Y"])),
              S.mth(nt, "MULTIPLY", sep.outputs["Y"], S.mth(nt, "ABSOLUTE", nrm.outputs["X"])))
    seam, near, hs = _seams(S, nt, h, z, 3.0, 2.4, 0.025)
    big = S.noise(nt, pos, 0.35, 6, 0.6).outputs[0]
    fine = S.noise(nt, pos, 9.0, 4, 0.7).outputs[0]
    # chipped edges: bites out of the panels along the seams, the fresh concrete paler
    chip = S.mth(nt, "MULTIPLY", near, S.map_range(nt, S.noise(nt, pos, 2.6, 3, 0.6).outputs[0], 0.58, 0.64))
    # soot running down in streaks, heavier low down and near the plumes
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.6, 1.6, 0.07)
    nt.links.new(pos, mp.inputs["Vector"])
    streak = S.map_range(nt, S.noise(nt, mp.outputs[0], 1.0, 6, 0.65).outputs[0], 0.38, 0.72)
    d = _plume_dist(S, nt, sep, engines)
    heat = S.mth(nt, "MULTIPLY", S.map_range(nt, d, 4.0, 10.0, 1.0, 0.0), S.map_range(nt, z, 16.0, 6.0, 0.45, 1.0))
    deep = S.map_range(nt, z, 15.0, 0.0, 0.0, 0.55)
    soot = S.mth(nt, "MINIMUM", S.mth(nt, "ADD", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", streak, 0.75),
                                                          S.mth(nt, "MULTIPLY", heat, 0.6)), deep), 1.0)
    col = S.ramp(nt, big, [(0.25, (0.20, 0.19, 0.17)), (0.75, (0.36, 0.34, 0.30))])
    col = _mix(nt, S.mth(nt, "MULTIPLY", heat, 0.7), col, (0.13, 0.075, 0.04))          # burnt brown
    col = _mix(nt, S.mth(nt, "MULTIPLY", soot, 0.88), col, (0.012, 0.011, 0.010))       # soot black
    col = _mix(nt, S.mth(nt, "MULTIPLY", chip, S.map_range(nt, heat, 0.3, 0.8, 0.8, 0.25)), col, (0.24, 0.23, 0.21))
    # bolts along the horizontal seams, rust running down from the row under each seam
    zz = S.mth(nt, "MULTIPLY", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", z, 2.4)), 2.4)  # height above the seam below
    bolt = _dots(S, nt, z, hs, 2.4, 0.2, 0.6, 0.045)
    du = S.mth(nt, "ABSOLUTE", S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", hs, 0.6)), 0.5), 0.6))
    colid = nt.nodes.new("ShaderNodeTexWhiteNoise"); colid.noise_dimensions = "2D"
    nt.links.new(_comb(nt, S.mth(nt, "FLOOR", S.mth(nt, "DIVIDE", hs, 0.6)), S.mth(nt, "FLOOR", S.mth(nt, "DIVIDE", z, 2.4))), colid.inputs["Vector"])
    length = S.map_range(nt, colid.outputs["Value"], 0.0, 1.0, 0.15, 1.7)
    below = S.mth(nt, "SUBTRACT", 2.2, zz)                                             # metres under the bolt
    run = S.mth(nt, "MULTIPLY", S.map_range(nt, du, 0.05, 0.015),
                S.mth(nt, "MULTIPLY", S.mth(nt, "GREATER_THAN", below, 0.0),
                      S.map_range(nt, S.mth(nt, "DIVIDE", below, length), 1.0, 0.0)))
    rust = S.mth(nt, "MULTIPLY", run, S.map_range(nt, fine, 0.3, 0.7, 0.4, 0.95))
    col = _mix(nt, rust, col, (0.22, 0.085, 0.03))
    col = _mix(nt, bolt, col, (0.09, 0.06, 0.045))
    # deluge water running down in thin streams, some columns only, starting at different heights
    wv = S.noise(nt, _comb(nt, 0.0, S.mth(nt, "MULTIPLY", z, 0.35), 0.0), 1.0, 2, 0.5).outputs[0]
    hw = S.mth(nt, "ADD", hs, S.mth(nt, "MULTIPLY", wv, 0.5))
    sid = nt.nodes.new("ShaderNodeTexWhiteNoise"); sid.noise_dimensions = "1D"
    nt.links.new(S.mth(nt, "FLOOR", S.mth(nt, "DIVIDE", hw, 0.85)), sid.inputs["W"])
    fs = S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "DIVIDE", hw, 0.85)), 0.5))
    top = S.map_range(nt, sid.outputs["Value"], 0.0, 1.0, 4.0, 15.0)
    stream = S.mth(nt, "MULTIPLY", S.map_range(nt, fs, 0.055, 0.02),
                   S.mth(nt, "MULTIPLY", S.mth(nt, "GREATER_THAN", sid.outputs["Value"], 0.45),
                         S.map_range(nt, S.mth(nt, "SUBTRACT", top, z), 0.0, 0.8)))
    flow = nt.nodes.new("ShaderNodeVectorMath"); flow.operation = "ADD"          # ripples running down
    nt.links.new(pos, flow.inputs[0]); nt.links.new(_comb(nt, 0.0, 0.0, S.mth(nt, "MULTIPLY", tm, 3.5)), flow.inputs[1])
    ripple = S.noise(nt, flow.outputs[0], 7.0, 3, 0.6)
    wet = S.mth(nt, "MAXIMUM", stream, S.mth(nt, "MULTIPLY", S.map_range(nt, big, 0.55, 0.65), S.map_range(nt, z, 8.0, 2.0)))
    col = _mix(nt, S.mth(nt, "MULTIPLY", wet, 0.5), col, (0.01, 0.01, 0.01))
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, wet, 0.0, 1.0, 0.92, 0.04), b.inputs["Roughness"])
    height = S.mth(nt, "SUBTRACT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", fine, 0.6), S.mth(nt, "MULTIPLY", bolt, 1.2)),
                   S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", seam, 1.5), S.mth(nt, "MULTIPLY", chip, 1.2)))
    height = S.mth(nt, "ADD", height, S.mth(nt, "MULTIPLY", stream, S.mth(nt, "MULTIPLY", ripple.outputs[0], 0.5)))
    nt.links.new(S.bump(nt, height, 0.45, 0.03), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_deflector(S, engines):
    """Steel plates on the flame deflector."""
    m, nt, out = S.node_mat("PitDeflector")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    sep = _xyz(nt, pos)
    tm = _time(nt)
    ax = S.mth(nt, "ABSOLUTE", sep.outputs["X"])
    # plates 1.8 m down the slope (along |x|, times 1.09 for the slope), 1.5 m along y
    u = S.mth(nt, "MULTIPLY", ax, 1.09)
    seam, near, us = _seams(S, nt, u, sep.outputs["Y"], 1.8, 1.5, 0.02)
    rivet = S.mth(nt, "MAXIMUM", _dots(S, nt, us, sep.outputs["Y"], 1.8, 0.1, 0.22, 0.03),
                  _dots(S, nt, sep.outputs["Y"], us, 1.5, 0.1, 0.22, 0.03))
    d = _plume_dist(S, nt, sep, engines)
    heat = S.map_range(nt, d, 0.8, 7.5, 1.0, 0.0)
    big = S.noise(nt, pos, 0.4, 6, 0.6).outputs[0]
    fine = S.noise(nt, pos, 11.0, 4, 0.7).outputs[0]
    # heat-blistered paint: the paint survives further out, in raised blisters where it is hot
    vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 16.0
    nt.links.new(pos, vor.inputs["Vector"])
    paint = S.mth(nt, "MULTIPLY", S.map_range(nt, heat, 0.55, 0.3),
                  S.map_range(nt, S.noise(nt, pos, 1.3, 5, 0.6).outputs[0], 0.4, 0.5))
    blister = S.mth(nt, "MULTIPLY", S.map_range(nt, vor.outputs["Distance"], 0.32, 0.05),
                    S.mth(nt, "MULTIPLY", paint, S.map_range(nt, heat, 0.15, 0.45)))
    steel = S.ramp(nt, heat, [(0.0, (0.042, 0.04, 0.037)), (0.35, (0.055, 0.036, 0.024)),
                              (0.55, (0.036, 0.03, 0.055)), (0.75, (0.045, 0.037, 0.022)), (0.95, (0.012, 0.011, 0.01))])
    col = _mix(nt, paint, steel, (0.075, 0.072, 0.066))                                 # weathered grey paint
    # (kept dark: at the first try a pale, glossy deflector mirrored the sunset sky through the hole
    # like a glass floor and took the contrast from the plumes)
    col = _mix(nt, S.mth(nt, "MULTIPLY", blister, 0.8), col, (0.14, 0.08, 0.045))       # blisters scorched brown
    col = _mix(nt, S.mth(nt, "MULTIPLY", S.map_range(nt, big, 0.35, 0.7), 0.6), col, (0.015, 0.014, 0.012))  # soot
    col = _mix(nt, seam, col, (0.008, 0.008, 0.008))
    col = _mix(nt, S.mth(nt, "MULTIPLY", rivet, 0.7), col, (0.11, 0.09, 0.07))
    # wet: patches, and the water lying in the seams
    # (small patches, not mirrors: big glossy ones showed the sunset clouds through the hole)
    wet = S.mth(nt, "MAXIMUM", S.map_range(nt, S.noise(nt, pos, 2.2, 4, 0.6).outputs[0], 0.6, 0.64), S.mth(nt, "MULTIPLY", seam, 0.5))
    wet = S.mth(nt, "MULTIPLY", wet, S.map_range(nt, heat, 0.85, 0.5))                  # dry where the flames land
    col = _mix(nt, S.mth(nt, "MULTIPLY", wet, 0.45), col, (0.005, 0.005, 0.006))
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, wet, 0.0, 1.0, 0.75, 0.3), b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = 0.0                     # blasted, oxide-scaled steel: no mirror sheen
    spec = next(s for s in b.inputs if s.name in ("Specular IOR Level", "IOR Level"))
    nt.links.new(S.map_range(nt, wet, 0.0, 1.0, 0.25, 0.5), spec)
    height = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", fine, 0.35), S.mth(nt, "MULTIPLY", rivet, 1.0))
    height = S.mth(nt, "ADD", height, S.mth(nt, "MULTIPLY", blister, 0.9))
    height = S.mth(nt, "SUBTRACT", height, S.mth(nt, "MULTIPLY", seam, 1.2))
    height = S.mth(nt, "MULTIPLY", height, S.map_range(nt, wet, 0.0, 1.0, 1.0, 0.3))    # water smooths it
    nt.links.new(S.bump(nt, height, 0.5, 0.02), b.inputs["Normal"])
    # hot spots where the flames land: glowing patches that flicker
    # (small and deep orange, right under each plume: at first they reached 2.4 m round each plume,
    # in big pale blobs that covered the deflector and read as clouds mirrored in the floor)
    hn = S.noise(nt, pos, 4.5, 3, 0.6, "4D"); nt.links.new(S.mth(nt, "MULTIPLY", tm, 2.5), hn.inputs["W"])
    hot = S.mth(nt, "MULTIPLY", S.map_range(nt, d, 1.3, 0.3), S.map_range(nt, hn.outputs[0], 0.56, 0.66))
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.3, 0.06, 1)
    nt.links.new(S.mth(nt, "MULTIPLY", hot, 4.0), em.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(b.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


def mat_floor(S):
    """The trench floor: wet concrete, puddles that mirror the plumes."""
    m, nt, out = S.node_mat("PitFloor")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    big = S.noise(nt, pos, 0.3, 6, 0.6).outputs[0]
    puddle = S.map_range(nt, S.noise(nt, pos, 0.45, 5, 0.55).outputs[0], 0.47, 0.53)
    col = S.ramp(nt, big, [(0.3, (0.03, 0.028, 0.026)), (0.7, (0.10, 0.095, 0.085))])
    col = _mix(nt, S.mth(nt, "MULTIPLY", puddle, 0.7), col, (0.004, 0.004, 0.005))
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, puddle, 0.0, 1.0, 0.25, 0.015), b.inputs["Roughness"])
    nt.links.new(S.bump(nt, S.mth(nt, "MULTIPLY", S.noise(nt, pos, 8.0, 4, 0.7).outputs[0], S.map_range(nt, puddle, 0.0, 1.0, 1.0, 0.0)),
                        0.4, 0.02), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_puddles(S):
    """Standing water on the deck: see-through except in the puddles, which are dark mirrors."""
    m, nt, out = S.node_mat("PitPuddles")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    sep = _xyz(nt, pos)
    n = S.noise(nt, pos, 0.55, 5, 0.55).outputs[0]
    edge = S.map_range(nt, sep.outputs["Y"], -S.HOLE_Y - 3.0, -S.HOLE_Y - 0.4, 0.0, 0.08)   # wetter toward the hole
    puddle = S.map_range(nt, S.mth(nt, "ADD", n, edge), 0.5, 0.535)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (0.006, 0.006, 0.007, 1); b.inputs["Roughness"].default_value = 0.02
    nt.links.new(S.bump(nt, S.noise(nt, pos, 6.0, 3, 0.6).outputs[0], 0.06, 0.01), b.inputs["Normal"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(puddle, mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(b.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m


def mat_grate(S):
    return S.principled("PitGrate", (0.05, 0.035, 0.025), metal=0.7, rough=0.5)


def mat_debris(S):
    m, nt, out = S.node_mat("PitDebris")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = S.noise(nt, tc.outputs["Object"], 6.0, 4, 0.6).outputs[0]
    col = S.ramp(nt, S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", n, 0.5), S.mth(nt, "MULTIPLY", oi.outputs["Random"], 0.5)),
                 [(0.3, (0.015, 0.015, 0.015)), (0.6, (0.07, 0.035, 0.018)), (0.8, (0.09, 0.085, 0.08))])
    nt.links.new(col, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.8
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_spark(S):
    m, nt, out = S.node_mat("PitSpark")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.62, 0.25, 1)
    em.inputs["Strength"].default_value = 40.0
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def mat_air(S, engines):
    """Faint steam wisps rising through the hole, and a haze that thickens with depth."""
    m, nt, out = S.node_mat("PitAir")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    sep = _xyz(nt, pos)
    tm = _time(nt)
    rise = nt.nodes.new("ShaderNodeVectorMath"); rise.operation = "SUBTRACT"
    nt.links.new(pos, rise.inputs[0]); nt.links.new(_comb(nt, 0.0, 0.0, S.mth(nt, "MULTIPLY", tm, 1.8)), rise.inputs[1])
    # Wisps: thin, stretched upward, faint, only high in the hole among the beams. (At the first
    # tries they were thick round puffs that the low sun lit pink, and read as clouds mirrored
    # in the floor.)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.7, 1.7, 0.22)
    nt.links.new(rise.outputs[0], mp.inputs["Vector"])
    n = S.noise(nt, mp.outputs[0], 0.8, 5, 0.65, "4D"); nt.links.new(S.mth(nt, "MULTIPLY", tm, 0.12), n.inputs["W"])
    wisp = S.map_range(nt, n.outputs[0], 0.6, 0.8)
    wisp.node.interpolation_type = "SMOOTHSTEP"
    away = S.map_range(nt, _plume_dist(S, nt, sep, engines), 1.9, 3.6)                 # kept off the plumes
    band = S.mth(nt, "MULTIPLY", S.map_range(nt, sep.outputs["Z"], 6.0, 9.0), S.map_range(nt, sep.outputs["Z"], 15.2, 12.5))
    wisp = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", wisp, away), band), 0.05)
    sc_ = nt.nodes.new("ShaderNodeVolumeScatter"); sc_.inputs["Color"].default_value = (0.8, 0.86, 0.95, 1)
    sc_.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(wisp, sc_.inputs["Density"])
    # Depth: a haze that mostly swallows light, thicker further down, so the bottom goes dark and soft
    # instead of glowing grey (a scattering haze lit the whole floor a flat pale blue)
    haze = S.map_range(nt, sep.outputs["Z"], 12.0, 0.5, 0.0, 0.12)
    ab = nt.nodes.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (0.55, 0.6, 0.7, 1)
    nt.links.new(haze, ab.inputs["Density"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(sc_.outputs[0], add.inputs[0]); nt.links.new(ab.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs["Volume"])
    return m


def _slope_z(x):
    return SLOPE_H * (1.0 - abs(x) / SLOPE_W)


def build(S, info):
    """Builds the pit's pieces, all hidden. Returns what update() needs."""
    engines = [tuple(e) for e in info["engines"]]
    hx, hy, z1 = S.HOLE_X, S.HOLE_Y, S.DECK_Z
    z0 = z1 - 7.6
    objs = []
    # liners on the hole's walls and the trench's long walls (5 cm proud of the plain faces)
    K = S.Kit()
    e = 0.05
    for sx in (-1, 1):
        K.box((min(sx * hx, sx * (hx - e)), -hy, z0), (max(sx * hx, sx * (hx - e)), hy, z1))
        K.box((-hx, min(sx * hy, sx * (hy - e)), z0), (hx, max(sx * hy, sx * (hy - e)), z1))
        K.box((-S.ML_X, min(sx * TRENCH_Y, sx * (TRENCH_Y - e)), 0.0), (S.ML_X, max(sx * TRENCH_Y, sx * (TRENCH_Y - e)), z0))
    objs.append(K.finish("PitWalls", mat_wall(S, engines)))
    # steel plates over the deflector's slopes (4 cm above them) and its two end faces
    bm = bmesh.new()
    lift = 0.04 / math.cos(math.atan(SLOPE_H / SLOPE_W))
    for sx in (-1, 1):
        q = [(sx * SLOPE_W, -SLOPE_D, lift), (0.0, -SLOPE_D, SLOPE_H + lift), (0.0, SLOPE_D, SLOPE_H + lift), (sx * SLOPE_W, SLOPE_D, lift)]
        bm.faces.new([bm.verts.new(p) for p in q])                # plain quads: the detail is in the material
    for sy in (-1, 1):
        y = sy * (SLOPE_D + 0.03)
        bm.faces.new([bm.verts.new(p) for p in ((-SLOPE_W, y, 0.0), (0.0, y, SLOPE_H), (SLOPE_W, y, 0.0))])
    me = bpy.data.meshes.new("PitDeflector"); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = False
    o = bpy.data.objects.new("PitDeflector", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat_deflector(S, engines)); objs.append(o)
    # the floor of the trench (beside and beyond the deflector)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ((-S.ML_X, -TRENCH_Y, 0.01), (S.ML_X, -TRENCH_Y, 0.01),
                                            (S.ML_X, TRENCH_Y, 0.01), (-S.ML_X, TRENCH_Y, 0.01))])
    me = bpy.data.meshes.new("PitFloor"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("PitFloor", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat_floor(S)); objs.append(o)
    # a drain grate in each side gutter (between the deflector's ends and the trench walls)
    G = S.Kit()
    yc = (SLOPE_D + TRENCH_Y) / 2
    for sy, (xa, xb) in ((1, (-5.5, -2.5)), (1, (3.0, 6.0)), (-1, (-4.0, -1.0))):
        y0, y1 = sy * yc - 0.28, sy * yc + 0.28
        G.box((xa - 0.06, y0 - 0.06, 0.0), (xb + 0.06, y0, 0.07)); G.box((xa - 0.06, y1, 0.0), (xb + 0.06, y1 + 0.06, 0.07))
        G.box((xa - 0.06, y0, 0.0), (xa, y1, 0.07)); G.box((xb, y0, 0.0), (xb + 0.06, y1, 0.07))
        x = xa + 0.1
        while x < xb - 0.05:
            G.box((x - 0.02, y0, 0.02), (x + 0.02, y1, 0.07)); x += 0.12
    objs.append(G.finish("PitGrates", mat_grate(S)))
    # the dark channel under each grate
    bm = bmesh.new()
    for sy, (xa, xb) in ((1, (-5.5, -2.5)), (1, (3.0, 6.0)), (-1, (-4.0, -1.0))):
        y0, y1 = sy * yc - 0.28, sy * yc + 0.28
        bm.faces.new([bm.verts.new(p) for p in ((xa, y0, 0.015), (xb, y0, 0.015), (xb, y1, 0.015), (xa, y1, 0.015))])
    me = bpy.data.meshes.new("PitDrains"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("PitDrains", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(S.principled("PitDrainBlack", (0.003, 0.003, 0.003), rough=0.9)); objs.append(o)
    # scattered debris: chunks of concrete and bits of steel, in the gutters and on the slopes
    # away from where the flames land
    rng = random.Random(11)
    D = S.Kit()
    n = 0
    while n < 70:
        x = rng.uniform(-11.0, 11.0)
        if rng.random() < 0.45:
            y = rng.choice((-1, 1)) * rng.uniform(SLOPE_D + 0.05, TRENCH_Y - 0.1); zb = 0.01
        else:
            y = rng.uniform(-SLOPE_D + 0.3, SLOPE_D - 0.3); zb = _slope_z(x) + 0.04
            if min(math.hypot(x - ex, y - ey) for ex, ey in engines) < 3.0:
                continue
        s = rng.uniform(0.04, 0.22) * (2.2 if rng.random() < 0.1 else 1.0)
        D.box((x - s, y - s * rng.uniform(0.4, 1.0), zb), (x + s * rng.uniform(0.5, 1.2), y + s * 0.6, zb + s * rng.uniform(0.3, 0.8)))
        n += 1
    objs.append(D.finish("PitDebris", mat_debris(S)))
    # The deck in front of the hole: from the wait's camera this strip (x -1 to 6, y -7.4 to the
    # edge, ray-tested) is the only floor in the picture; the trench floor itself is out of sight.
    # Puddles from the deluge, a drain grate, debris, and a bolted steel lip along the hole's edge.
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ((-4.0, -hy - 3.2, z1 + 0.004), (9.0, -hy - 3.2, z1 + 0.004),
                                            (9.0, -hy - 0.26, z1 + 0.004), (-4.0, -hy - 0.26, z1 + 0.004))])
    me = bpy.data.meshes.new("PitPuddles"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("PitPuddles", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat_puddles(S)); o.visible_shadow = False; objs.append(o)
    G = S.Kit()
    xa, xb, y0, y1, zt = 1.4, 3.4, -hy - 1.55, -hy - 0.95, z1 + 0.06
    G.box((xa - 0.06, y0 - 0.06, z1), (xb + 0.06, y0, zt)); G.box((xa - 0.06, y1, z1), (xb + 0.06, y1 + 0.06, zt))
    G.box((xa - 0.06, y0, z1), (xa, y1, zt)); G.box((xb, y0, z1), (xb + 0.06, y1, zt))
    x = xa + 0.08
    while x < xb - 0.04:
        G.box((x - 0.018, y0, z1 + 0.02), (x + 0.018, y1, zt)); x += 0.1
    G.box((-hx, -hy - 0.26, z1), (hx, -hy, z1 + 0.09))                    # the lip
    k = -hx + 0.15
    while k < hx:
        G.box((k - 0.035, -hy - 0.17, z1 + 0.09), (k + 0.035, -hy - 0.1, z1 + 0.13)); k += 0.45
    objs.append(G.finish("PitDeckSteel", mat_grate(S)))
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ((xa, y0, z1 + 0.006), (xb, y0, z1 + 0.006), (xb, y1, z1 + 0.006), (xa, y1, z1 + 0.006))])
    me = bpy.data.meshes.new("PitDeckDrain"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("PitDeckDrain", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(bpy.data.materials["PitDrainBlack"]); objs.append(o)
    D = S.Kit()
    m_ = 0
    while m_ < 22:
        x = rng.uniform(-1.5, 7.0); y = rng.uniform(-hy - 2.0, -hy - 0.35)
        if xa - 0.2 < x < xb + 0.2 and y0 - 0.2 < y < y1 + 0.2:
            continue
        s = rng.uniform(0.03, 0.12)
        D.box((x - s, y - s * rng.uniform(0.4, 1.0), z1), (x + s * rng.uniform(0.5, 1.3), y + s * 0.7, z1 + s * rng.uniform(0.3, 0.7)))
        m_ += 1
    objs.append(D.finish("PitDeckDebris", bpy.data.materials["PitDebris"]))
    # steam and haze in the hole and the trench under it
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, 0.0, (0.2 + z1 + 1.0) / 2))
    air = bpy.context.object; air.name = "PitAir"
    air.scale = (2 * hx - 0.2, 2 * TRENCH_Y - 0.2, z1 + 1.0 - 0.2)
    bpy.ops.object.transform_apply(scale=True)
    air.data.materials.append(mat_air(S, engines)); objs.append(air)
    # sparks: thin glowing streaks, rebuilt each frame
    me = bpy.data.meshes.new("PitSparks")
    me.from_pydata([(0, 0, 0)] * (4 * N_SPARKS), [], [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(N_SPARKS)])
    o = bpy.data.objects.new("PitSparks", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat_spark(S)); o.visible_shadow = False; objs.append(o)
    sparks = []
    for i in range(N_SPARKS):
        ex, ey = engines[i % len(engines)]
        sparks.append({"at": (ex + rng.uniform(-0.6, 0.6), ey + rng.uniform(-0.6, 0.6)),
                       "phase": rng.uniform(0, SPARK_LIFE), "v": (math.copysign(rng.uniform(6, 15), ex) or 8.0,
                                                                  rng.uniform(-4, 4), rng.uniform(1.5, 7.0))})
    # lights: the plumes' blue-white glow on the walls, the hot spots' orange
    lights = []
    for i, (ex, ey) in enumerate(engines):
        for name, loc, power, col, size in ((f"PitBounce{i}", (ex, ey, 9.5), 800.0, (0.72, 0.84, 1.0), 1.6),):
            L = bpy.data.lights.new(name, "POINT"); L.energy = power; L.color = col; L.shadow_soft_size = size
            lo = bpy.data.objects.new(name, L); lo.location = loc
            bpy.context.scene.collection.objects.link(lo); objs.append(lo)
            lights.append((lo, power, 1.7 * i + 0.3))
    for sx in (-1, 1):
        L = bpy.data.lights.new(f"PitHot{sx}", "POINT"); L.energy = 500.0; L.color = (1.0, 0.45, 0.15); L.shadow_soft_size = 1.0
        lo = bpy.data.objects.new(f"PitHot{sx}", L); lo.location = (sx * 2.3, 0.0, _slope_z(2.3) + 0.8)
        bpy.context.scene.collection.objects.link(lo); objs.append(lo)
        lights.append((lo, 500.0, 4.1 + sx))
    for lo, _, _ in lights:
        # Light the pit's surfaces only, not the simulated steam lying in the trench: lit by these it
        # showed as orange-white puffs that read as clouds mirrored in the floor.
        lo.visible_volume_scatter = False
    for o in objs:
        o.hide_render = True
    mats = [bpy.data.materials[n] for n in ("PitWall", "PitDeflector", "PitAir")]
    print(f"PIT {len(objs)} objects, {n} debris, {N_SPARKS} sparks")
    return {"objs": objs, "mats": mats, "sparks": sparks, "spark_obj": bpy.data.objects["PitSparks"], "lights": lights}


def _flicker(t, seed):
    return 1.0 + 0.22 * math.sin(2 * math.pi * 7.3 * t + seed) + 0.13 * math.sin(2 * math.pi * 13.7 * t + 2.1 * seed) \
        + 0.08 * math.sin(2 * math.pi * 23.1 * t + 0.7 * seed)


def update(p, on, t, cam_loc):
    """Shows the pit in shots that ask for it ("pit": True), with this frame's flicker and sparks."""
    if p is None:
        return
    hide = tuple(h for h in os.environ.get("SLS_HIDE", "").split(",") if h)     # (test stills only)
    for o in p["objs"]:
        o.hide_render = not on or bool(hide and o.name.startswith(hide))
    if not on:
        return
    for m in p["mats"]:
        m.node_tree.nodes["PitTime"].outputs[0].default_value = t
    for lo, power, seed in p["lights"]:
        lo.data.energy = power * _flicker(t, seed)
    co = []
    g = 9.8
    for s in p["sparks"]:
        age = (t + s["phase"]) % SPARK_LIFE
        x0, y0 = s["at"]; vx, vy, vz = s["v"]
        z0 = _slope_z(x0) + 0.15
        pos = Vector((x0 + vx * age, y0 + vy * age, z0 + vz * age - 0.5 * g * age * age))
        vel = Vector((vx, vy, vz - g * age))
        tail = pos - vel * 0.022                                  # a short streak, as a shutter would draw it
        side = vel.cross(cam_loc - pos)
        side = side.normalized() * 0.018 if side.length > 1e-6 else Vector((0.018, 0, 0))
        if pos.z < _slope_z(pos.x) or age > SPARK_LIFE * 0.92:    # landed or burnt out: hidden in the slope
            pos = tail = Vector((x0, y0, -5.0))
        co += [*(tail - side), *(tail + side), *(pos + side), *(pos - side)]
    me = p["spark_obj"].data
    me.vertices.foreach_set("co", co)
    me.update()
