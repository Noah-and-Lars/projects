"""The interior's lettering, rebuilt sharp (see labels.py for how it is placed).

Everything here is measured on the model's own textures; positions are pixels of the texture
file. What is rebuilt: the main dial (scales, numbers, needle), the numbers and units of the
six small dials, the lettering of the stalk switches, the gear-ratio plate, the start button
and the row of gear letters. Pictograms (wipers, lights, the dotted steering-wheel buttons)
and the maker's own logos stay as the model has them.
"""
import car
import labels
from labels import arc, line, on_dial, tick

INTERIOR_TEX = ("InteriorA_Material_baseColor", "InteriorA_Material_normal", 1024)
PLATE_TEX = ("Grille4A_Material_baseColor", "Grille4A_Material_normal", 256)

DIAL = (239.3, 340.0)     # centre of the main dial


def materials():
    return {
        "lit": labels.material("LabelLit", (0.92, 0.94, 0.96), glow=1.2),       # back-lit dial markings
        "needle": labels.material("LabelNeedle", (1.0, 0.16, 0.03), glow=2.5),
        "print": labels.material("LabelPrint", (0.82, 0.82, 0.80)),             # printed on switches
        "engraved": labels.material("LabelEngraved", (0.42, 0.42, 0.44)),       # gear letters
    }


def main_dial(put, m):
    cx, cy = DIAL
    marks, red = [], []
    # outer dashed ring
    a = 0.0
    while a < 359.0:
        marks += arc(cx, cy, 231.0, a, a + 2.3, 2.2, steps=2)
        a += 3.33
    # rev counter: 0 to 8 (x1000), 40 degrees per thousand, 0 at the bottom
    for n in range(9):
        marks.append(tick(cx, cy, 40.0 * n, 214.0, 229.0, 2.2))
        marks.append(tick(cx, cy, 40.0 * n + 20.0, 217.0, 226.0, 1.6))
        put.text(str(n), *on_dial(cx, cy, 40.0 * n, 202.0), 15.0, m["lit"], bold=True)
    put.text("rpm", cx + 36.0, cy - 202.0, 9.0, m["lit"])
    put.text("x1000", cx + 36.5, cy - 213.5, 4.6, m["lit"])
    # speedometer: 24 degrees per 30 km/h, 0 at the bottom, up to 420
    for k in range(15):
        marks.append(tick(cx, cy, 24.0 * k, 164.0, 176.0, 1.7))
        marks.append(tick(cx, cy, 24.0 * k + 12.0, 169.0, 176.0, 1.2))
        if k:
            put.text(str(30 * k), *on_dial(cx, cy, 24.0 * k, 148.0), 10.0, m["lit"])
    put.text("km/h", cx + 33.0, cy - 151.0, 8.5, m["lit"])
    # boost gauge in the middle: 45 degrees per 0.5 bar
    boost = {45: "0.5", 90: "1", 135: "1.5", 180: "2", 225: "2.5", 270: "-1", 315: "-0.5"}
    for ang, label in boost.items():
        put.text(label, *on_dial(cx, cy, ang, 105.0), 10.0, m["lit"])
        if ang != 270:
            marks.append(tick(cx, cy, ang, 76.0, 89.0, 1.5))
            fx, fy = on_dial(cx, cy, ang, 76.0)
            for spread in (-38.0, 38.0):
                tx, ty = on_dial(fx, fy, ang + 180.0 + spread, 6.5)
                marks.append(line(fx, fy, tx, ty, 1.5))
    for i in range(8):
        marks.append(tick(cx, cy, 22.5 + 45.0 * i, 84.0, 91.0, 1.3))
    put.text("BOOST", cx - 43.5, cy + 0.5, 9.0, m["lit"])
    put.text("bar", cx + 28.5, cy - 31.0, 9.0, m["lit"])
    # the needle: a slim loop hanging from the hub with a red pointer, resting at zero
    r, top, bottom = 14.5, cy, cy - 118.0
    loop = arc(cx, top, r, 90.0, 270.0, 1.8, steps=24)            # round end over the hub
    loop += arc(cx, bottom, r, -90.0, 90.0, 1.8, steps=24)        # round end at the bottom
    loop.append(line(cx - r, top, cx - r, bottom, 1.8))
    loop.append(line(cx + r, top, cx + r, bottom, 1.8))
    red.append(line(cx, cy - 72.0, cx, cy - 102.0, 2.6))
    red.append(line(cx, cy - 131.0, cx, cy - 160.0, 2.6))
    put.text("0", cx, cy - 104.5, 9.0, m["lit"])
    put.text("0", cx, cy - 143.0, 9.0, m["lit"])
    put.strokes("dial", marks, m["lit"], at=DIAL)
    put.strokes("needle", red, m["needle"], at=DIAL, turns=True)
    put.strokes("needle_loop", loop, m["lit"], at=DIAL, turns=True)


SMALL_DIALS = [   # text, x, y, height
    ("°C", 643.3, 496.0, 7.0), ("120", 665.0, 482.7, 8.0), ("125", 513.3, 395.0, 8.0), ("150", 718.3, 395.0, 8.0),
    ("°C", 550.0, 326.7, 7.0), ("°C", 681.7, 326.7, 7.0),
    ("F", 945.0, 485.0, 9.0), ("8", 772.7, 388.3, 8.0), ("5", 996.0, 398.3, 8.0),
    ("bar", 819.3, 329.3, 7.0), ("bar", 958.3, 330.7, 7.0),
]


def small_dials(put, m):
    for string, x, y, h in SMALL_DIALS:
        put.text(string, x, y, h, m["lit"])


def stalk_switches(put, m):
    w = m["print"]
    put.text("ENGAGE", 453.0, 580.4, 5.4, w, bold=True)
    put.text("DISENGAGE", 453.0, 572.4, 5.4, w, bold=True)
    # parking brake sign: P in a circle between two brackets
    px, py = 456.0, 607.6
    put.text("P", px, py, 12.0, w, bold=True)
    sign = arc(px, py, 12.6, 0.0, 360.0, 1.8, steps=48)
    sign += arc(px, py, 19.5, 50.0, 130.0, 2.4, steps=16) + arc(px, py, 19.5, 230.0, 310.0, 2.4, steps=16)
    put.strokes("parking", sign, w, at=(px, py))
    for i, ch in enumerate("PRESS"):
        put.text(ch, 488.0, 628.0 - 15.0 * i, 10.0, w)
        put.text(ch, 507.0, 627.0 - 16.6 * i, 11.5, w)
    for i, ch in enumerate("TRIP RESET"):
        if ch != " ":
            put.text(ch, 520.0, 640.0 - 9.9 * i, 5.0, w)
    put.text("PULL", 550.0, 606.4, 4.4, w, bold=True)
    put.text("PUSH", 597.0, 606.4, 4.4, w, bold=True)


GEAR_LETTERS = (("1", 18.7), ("2", 58.7), ("3", 100.0), ("4", 141.0), ("5", 181.0), ("6", 222.0), ("R", 263.0), ("D", 303.0))


def gear_letters(put, m):
    for ch, x in GEAR_LETTERS:
        put.text(ch, x, 610.0, 31.0, m["engraved"], squeeze=1.25)


def ratio_plate(put, m):
    w = m["print"]
    for ch, x in (("E", 41.6), ("S", 74.0), ("S", 107.6)):
        put.text(ch, x, 219.0, 13.0, w, bold=True)
    for word, x in (("Engage", 41.0), ("Shift", 74.0), ("System", 107.6)):
        put.text(word, x, 204.4, 4.6, w)
    put.text("Road", 37.0, 187.6, 8.0, w)
    put.text("Track", 112.0, 187.6, 8.0, w)
    road = ("1 = 4.72   2 = 2.87", "3 = 1.77   4 = 1.37", "5 = 1.07   6 = 0.85")
    track = ("1 = 3.73   2 = 2.25", "3 = 1.77   4 = 1.37", "5 = 1.07   6 = 0.86")
    for i in range(3):
        put.text(road[i], 37.0, 174.4 - 9.4 * i, 5.2, w)
        put.text(track[i], 112.0, 174.4 - 9.4 * i, 5.2, w)
    rules = [line(4.0, 196.6, 146.0, 196.6, 1.2), line(74.4, 148.0, 74.4, 193.0, 1.2)]
    put.strokes("rules", rules, w, at=(74.0, 176.0))
    put.text("ENGINE", 202.0, 238.0, 8.0, w, spacing=1.15)
    put.text("START", 202.0, 220.0, 13.0, w, bold=True, spacing=1.1)
    put.text("STOP", 202.0, 197.0, 13.0, w, bold=True, spacing=1.1)


# old lettering to take out of the textures before the sharp one goes on (file pixels)
WIPE_INTERIOR = {
    "discs": [(DIAL[0], DIAL[1], 235.0)],
    "boxes": [
        (634, 489, 653, 503), (652, 476, 679, 490), (500, 389, 527, 402), (705, 389, 732, 402),
        (542, 321, 558, 333), (673, 321, 690, 333), (939, 478, 951, 492), (767, 382, 779, 395),
        (990, 392, 1002, 405), (809, 324, 830, 335), (948, 325, 969, 336),
        (425, 566, 481, 586), (430, 588, 482, 628), (482, 558, 496, 637), (498, 550, 515, 637),
        (516, 545, 525, 645), (539, 601, 561, 612), (586, 601, 608, 612)],
}
FLAT_INTERIOR = [("flat", 5, 588, 325, 632)]                       # the pressed-in gear letters
WIPE_PLATE = {"boxes": [(2, 146, 150, 228), (152, 186, 254, 246)]}
FLAT_PLATE = [("flat", 2, 146, 150, 228)]


# parts of the interior texture that are lit from behind: (x from, x to, y from, y to) in file pixels
BACKLIT = [(490, 1020, 255, 525), (635, 1015, 540, 765)]               # the six small gauges, the wheel's buttons


def backlight(car_parts):
    """Lets the bright lines of the small gauges and the buttons shine, as strong as the node
    "DialPower" says (0 = off, as the model has it). Returns that node."""
    mat = next(m for m in car_parts["body"]["Interior"].data.materials if "InteriorA" in m.name)
    nt = mat.node_tree
    if "DialPower" in nt.nodes:
        return nt.nodes["DialPower"]
    N, L = nt.nodes.new, nt.links.new
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = b.inputs["Base Color"].links[0].from_socket
    uv = N("ShaderNodeTexCoord"); xy = N("ShaderNodeSeparateXYZ")
    L(uv.outputs["UV"], xy.inputs[0])
    def maths(op, a, c):
        n = N("ShaderNodeMath"); n.operation = op
        for k, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                L(v, n.inputs[k])
        return n.outputs[0]
    where = None
    for x0, x1, y0, y1 in BACKLIT:
        inside = None
        for socket, lo, hi in ((xy.outputs["X"], x0 / 1024.0, x1 / 1024.0), (xy.outputs["Y"], 1.0 - y1 / 1024.0, 1.0 - y0 / 1024.0)):
            part = maths("MULTIPLY", maths("GREATER_THAN", socket, lo), maths("LESS_THAN", socket, hi))
            inside = part if inside is None else maths("MULTIPLY", inside, part)
        where = inside if where is None else maths("ADD", where, inside)
    split = N("ShaderNodeSeparateColor"); L(tex, split.inputs[0])
    lines = N("ShaderNodeMapRange"); lines.inputs["From Min"].default_value, lines.inputs["From Max"].default_value = 0.10, 0.45
    L(split.outputs[0], lines.inputs["Value"])
    power = N("ShaderNodeValue"); power.name = "DialPower"; power.outputs[0].default_value = 0.0
    L(tex, b.inputs["Emission Color"])
    L(maths("MULTIPLY", maths("MULTIPLY", where, lines.outputs["Result"]), power.outputs[0]), b.inputs["Emission Strength"])
    return power


def rebuild(car_parts):
    """Wipes the old lettering and puts the sharp one on. Returns (labels made, spots not found)."""
    m = materials()
    root = car_parts["root"]
    report = []
    for (base, normal, size), wipe, flat, part, jobs in (
            (INTERIOR_TEX, WIPE_INTERIOR, FLAT_INTERIOR, "Interior", (main_dial, small_dials, stalk_switches, gear_letters)),
            (PLATE_TEX, WIPE_PLATE, FLAT_PLATE, "Grille4", (ratio_plate,))):
        img = car.find_image(base)
        px = labels.wipe_marks(car.read_pixels(img), wipe.get("boxes", ()), wipe.get("discs", ()), radius=4, ref=size)
        car.write_pixels(img, px)
        nimg = car.find_image(normal)
        car.write_pixels(nimg, car.apply_patches(car.read_pixels(nimg), flat, size))
        put = labels.Placer(car_parts["body"][part], size, part, parent=root)
        for job in jobs:
            job(put, m)
        report.append((part, len(put.made), put.missed))
        car_parts.setdefault("labels", []).extend(put.made)
    return report
