"""Builds the car cinematic scene inside an open Blender window.

Start it with Blender's normal window (not in the background), so the scene can be watched
while it appears:

    blender --python car-cinematic/blender/build.py -- --models <model folder> --out <render folder>

Options (after the --):
  --models DIR   folder that holds the downloaded models (or set ROCKET_MODELS)
  --out DIR      folder for renders and screenshots, outside the repository (or set CAR_RENDERS)
  --live         keep a control folder open so the scene can be changed while Blender runs
  --nobrand      take the maker's badges, logos and names off the car (default: keep them)

Nothing is rendered by this script on its own.
"""
import importlib
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import badge  # noqa: E402
import car  # noqa: E402
import interior  # noqa: E402
import labels  # noqa: E402
import live  # noqa: E402
import outside  # noqa: E402
import scene  # noqa: E402
import shoot  # noqa: E402
import shots  # noqa: E402
import stage  # noqa: E402
import warehouse  # noqa: E402

FPS = 30      # the tempo and the cuts live in shots.py
RES = (1080, 1920)

STATE = {}


def options():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {"models": os.environ.get("ROCKET_MODELS"), "out": os.environ.get("CAR_RENDERS"), "live": False, "nobrand": False}
    i = 0
    while i < len(a):
        if a[i] in ("--live", "--nobrand"):
            out[a[i][2:]] = True
        elif a[i] in ("--models", "--out") and i + 1 < len(a):
            out[a[i][2:]] = a[i + 1]
            i += 1
        i += 1
    if not out["models"]:
        raise SystemExit("give the model folder with --models (or set ROCKET_MODELS)")
    return out


def say(text):
    """Progress line in the terminal and in Blender's status bar."""
    print("BUILD", text, flush=True)
    try:
        bpy.context.workspace.status_text_set("Car cinematic: " + text)
    except Exception:
        pass


def empty_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images,
                  bpy.data.lights, bpy.data.cameras):
        for d in list(block):
            if d.users == 0:
                block.remove(d)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.render.fps = FPS
    sc.unit_settings.system = "METRIC"


def run(o):
    """One step per timer tick, so the window redraws between steps and the scene appears bit by bit."""
    t0 = time.time()
    empty_scene()
    todo = list(scene.STEPS)

    def tick():
        if not todo:
            say("ready (%.0f s). Look around: middle mouse = orbit, wheel = zoom, Shift+middle = pan." % (time.time() - t0))
            return None
        step = todo.pop(0)
        try:
            step(o, STATE, say)
        except Exception:
            import traceback
            traceback.print_exc()
            say("stopped: " + step.__name__ + " failed, see the terminal")
            return None
        return 0.1

    bpy.app.timers.register(tick, first_interval=0.5)


def rebuild():
    """Re-reads the scripts and builds everything again (used from the control folder)."""
    for m in (car, badge, labels, interior, warehouse, stage, outside, shots, shoot, scene):
        importlib.reload(m)
    run(STATE["options"])


def no_splash_once():
    """Keeps the start-up picture from covering the scene, without changing the saved settings."""
    prefs = bpy.context.preferences
    was, dirty = prefs.view.show_splash, prefs.is_dirty
    prefs.view.show_splash = False

    def restore():
        prefs.view.show_splash = was
        prefs.is_dirty = dirty
    bpy.app.timers.register(restore, first_interval=3.0)


if __name__ == "__main__":
    opts = options()
    no_splash_once()
    STATE["options"] = opts
    if opts["live"]:
        if not opts["out"]:
            raise SystemExit("--live needs --out (or CAR_RENDERS) for its control folder")
        live.start(os.path.join(opts["out"], "control"),
                   {"bpy": bpy, "STATE": STATE, "rebuild": rebuild, "shoot": shoot, "stage": stage, "shots": shots, "outside": outside})
    run(opts)
