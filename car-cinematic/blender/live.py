"""Remote control for the open Blender window (development helper).

Blender stays open with its normal window. A small timer looks into <control>/in for .py files,
runs each one inside Blender and writes what it printed to <control>/out/<same name>.txt.
That way the scene can be changed, inspected and screenshotted without closing the window.
Only active when build.py is started with --live.
"""
import contextlib
import glob
import io
import os
import traceback

import bpy


def view3d_override():
    """Window, 3D viewport area and its main region, for operators that need them."""
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == "VIEW_3D":
                region = next(r for r in area.regions if r.type == "WINDOW")
                return {"window": win, "screen": win.screen, "area": area, "region": region}
    return None


def view(target=(0.0, 0.0, 0.55), distance=7.0, yaw=35.0, pitch=12.0, lens=50.0):
    """Points the viewport at `target`. yaw 0 = in front of the car's nose, 90 = the car's left
    side, 180 = behind it; pitch = how far above the horizon the viewer is (degrees)."""
    import math
    from mathutils import Vector
    ov = view3d_override()
    r3d = ov["area"].spaces.active.region_3d
    y, p = math.radians(yaw), math.radians(pitch)
    back = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    r3d.view_perspective = "PERSP"
    r3d.view_location = Vector(target)
    r3d.view_distance = distance
    r3d.view_rotation = back.to_track_quat("Z", "Y")
    ov["area"].spaces.active.lens = lens


def shot(path, max_width=1500, box=None):
    """Saves a picture of the 3D viewport exactly as it is on screen (not a render).
    box = (left, bottom, right, top) as fractions of the viewport cuts out a part of it."""
    ov = view3d_override()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with bpy.context.temp_override(**ov):
        bpy.ops.wm.redraw_timer(type="DRAW_WIN_SWAP", iterations=1)
        bpy.ops.screen.screenshot(filepath=path)
    # the screenshot is the whole window: cut it down to the 3D viewport
    import numpy as np
    a = ov["area"]
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[a.y:a.y + a.height, a.x:a.x + a.width]
    if box:
        ah, aw = px.shape[:2]
        px = px[int(box[1] * ah):int(box[3] * ah), int(box[0] * aw):int(box[2] * aw)]
    step = max(1, int(np.ceil(px.shape[1] / max_width)))
    px = px[::step, ::step]
    out = bpy.data.images.new("shot_tmp", px.shape[1], px.shape[0], alpha=False)
    out.pixels.foreach_set(np.ascontiguousarray(px).ravel())
    out.filepath_raw = path
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(img)
    bpy.data.images.remove(out)
    print("SHOT", path, px.shape[1], "x", px.shape[0])


def start(control_dir, namespace):
    inbox = os.path.join(control_dir, "in")
    outbox = os.path.join(control_dir, "out")
    os.makedirs(inbox, exist_ok=True)
    os.makedirs(outbox, exist_ok=True)
    namespace.setdefault("shot", shot)
    namespace.setdefault("view", view)
    namespace.setdefault("view3d_override", view3d_override)

    def tick():
        for path in sorted(glob.glob(os.path.join(inbox, "*.py"))):
            name = os.path.splitext(os.path.basename(path))[0]
            buf = io.StringIO()
            try:
                with open(path, encoding="utf-8") as f:
                    src = f.read()
                os.remove(path)
                with contextlib.redirect_stdout(buf):
                    exec(compile(src, path, "exec"), namespace)
            except Exception:
                buf.write(traceback.format_exc())
            tmp = os.path.join(outbox, name + ".tmp")
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(buf.getvalue())
            os.replace(tmp, os.path.join(outbox, name + ".txt"))
        return 0.25

    bpy.app.timers.register(tick, first_interval=0.5, persistent=True)
    print("LIVE control folder:", control_dir)
