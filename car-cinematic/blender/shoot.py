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


def clip(folder, first, last, percent=100):
    """Renders frames `first`..`last` as numbered pictures into `folder`, with the render window
    open. Returns at once; when the last frame is done, <folder>/done.txt says how long it took."""
    sc = bpy.context.scene
    os.makedirs(folder, exist_ok=True)
    note = os.path.join(folder, "done.txt")
    if os.path.exists(note):
        os.remove(note)
    old = (sc.frame_start, sc.frame_end)

    def restore(*_args):
        sc.frame_start, sc.frame_end = old
        for handlers in (bpy.app.handlers.render_complete, bpy.app.handlers.render_cancel):
            if restore in handlers:
                handlers.remove(restore)

    sc.frame_start, sc.frame_end = first, last
    sc.render.filepath = os.path.join(folder, "f_")
    sc.render.resolution_percentage = percent
    for handlers, fn in ((bpy.app.handlers.render_complete, _DONE), (bpy.app.handlers.render_cancel, _STOPPED)):
        if fn not in handlers:
            handlers.append(fn)
        handlers.append(restore)
    _RUN.update(t0=time.time(), note=note, path=folder)
    with bpy.context.temp_override(**live.view3d_override()):
        bpy.ops.render.render("INVOKE_DEFAULT", animation=True)
    print("RENDER started", folder, "frames", first, "to", last, flush=True)


def video(folder, out_path, fps=30):
    """Joins the numbered pictures in `folder` into one MP4 file (no graphics card needed).
    Done in a throw-away scene, so the real scene is not touched."""
    names = sorted(n for n in os.listdir(folder) if n.startswith("f_") and n.endswith(".png"))
    if not names:
        raise FileNotFoundError("no frames in " + folder)
    first = bpy.data.images.load(os.path.join(folder, names[0]))
    width, height = first.size
    bpy.data.images.remove(first)
    sc = bpy.data.scenes.new("JoinFrames")
    try:
        sc.render.resolution_x, sc.render.resolution_y = width, height
        sc.render.resolution_percentage = 100
        sc.render.fps = fps
        sc.frame_start, sc.frame_end = 1, len(names)
        sc.view_settings.view_transform = "Standard"       # the pictures are finished: no second grading
        editor = sc.sequence_editor_create()
        strip = editor.strips.new_image("frames", os.path.join(folder, names[0]), 1, 1)
        for n in names[1:]:
            strip.elements.append(n)
        settings = sc.render.image_settings
        if hasattr(settings, "media_type"):
            settings.media_type = "VIDEO"
        settings.file_format = "FFMPEG"
        sc.render.ffmpeg.format = "MPEG4"
        sc.render.ffmpeg.codec = "H264"
        sc.render.ffmpeg.constant_rate_factor = "HIGH"
        sc.render.ffmpeg.gopsize = 15
        sc.render.use_file_extension = False
        sc.render.filepath = out_path
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        bpy.ops.render.render(animation=True, scene=sc.name)
    finally:
        bpy.data.scenes.remove(sc)
    print("VIDEO", out_path, len(names), "frames", flush=True)
    return out_path
