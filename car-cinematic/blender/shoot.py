"""Renders a still with Blender's render window open, so the picture can be watched while it builds.

Never started by the build itself: the graphics card is shared, so a render is only ever
started on purpose (from the control folder, see live.py).
"""
import os
import time

import bpy

import live

_RUN = {}


def _finish(tag):
    def handler(*_args):
        if "t0" not in _RUN:
            return
        seconds = time.time() - _RUN.pop("t0")
        with open(_RUN["note"], "w", encoding="utf-8") as f:
            f.write("%s %.1f s\n" % (tag, seconds))
        print("RENDER %s after %.1f s -> %s" % (tag, seconds, _RUN["path"]), flush=True)
    return handler


_DONE, _STOPPED = _finish("done"), _finish("stopped")


def still(path, percent=100, samples=None, noise=None):
    """Starts the render and returns at once. When it ends, <path>.txt says how long it took.
    percent = size of the picture, samples = most light samples per pixel, noise = how clean a
    pixel must be before the renderer stops working on it (smaller = cleaner and slower)."""
    sc = bpy.context.scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    note = os.path.splitext(path)[0] + ".txt"
    if os.path.exists(note):
        os.remove(note)
    sc.render.filepath = path
    sc.render.resolution_percentage = percent
    if samples:
        sc.cycles.samples = samples
    if noise:
        sc.cycles.adaptive_threshold = noise
    for handlers, fn in ((bpy.app.handlers.render_complete, _DONE), (bpy.app.handlers.render_cancel, _STOPPED)):
        if fn not in handlers:
            handlers.append(fn)
    _RUN.update(t0=time.time(), note=note, path=path)
    with bpy.context.temp_override(**live.view3d_override()):
        bpy.ops.render.render("INVOKE_DEFAULT", write_still=True)
    print("RENDER started", path, flush=True)


def quality(samples, noise, fast_denoise=False, keep_scene=False):
    """Sets how much work goes into each picture.
    samples = most light samples per pixel; noise = how clean a pixel must be before the renderer
    moves on (bigger = faster, grainier before denoising); fast_denoise = quicker clean-up pass;
    keep_scene = keep the loaded scene in the graphics card between frames (for animations)."""
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = noise
    sc.cycles.adaptive_min_samples = 0 if not fast_denoise else 16
    sc.cycles.use_denoising = True
    sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    sc.cycles.denoising_prefilter = "FAST" if fast_denoise else "ACCURATE"
    sc.render.use_persistent_data = keep_scene


STILL = {"samples": 600, "noise": 0.01}
# Timed on the first still's view at 1080x1920 (RTX 3060 Ti, OptiX), scene kept on the card:
#   48 samples, noise 0.10:  7 s     64 samples, noise 0.08:  8 s
#   96 samples, noise 0.05: 12 s    160 samples, noise 0.03: 21 s    (still quality: 100 s)
# Dark walls and dark paint come out slightly blotchy at all four and may flicker from frame to
# frame; check with a short test clip before rendering the whole video.
ANIMATION = {"samples": 96, "noise": 0.05, "fast_denoise": True, "keep_scene": True}
