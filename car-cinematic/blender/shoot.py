"""Renders stills and clips with Blender's render window open, so the picture can be watched
while it builds.

Never started by the build itself: the graphics card is shared, so a render is only ever
started on purpose (from the control folder, see live.py), and it refuses to start while the
card is busy or another Blender is using it (force=True overrides that).
"""
import os
import time

import bpy

import live

_RUN = {}
OTHER_BLENDER_LIMIT = 8        # percent of the graphics card another Blender may use before a render here is refused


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


def card_in_use():
    """The graphics card is shared with another project. Returns a short reason if something else
    is working it right now, else None. (Looks at the card's load and at what every other open
    Blender is doing with the card.)"""
    import subprocess
    quiet = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        loads = []
        for _ in range(3):
            out = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"],
                                 capture_output=True, text=True, timeout=10, creationflags=quiet).stdout
            loads.append(int(out.strip().splitlines()[0]))
            time.sleep(0.4)
        if min(loads) > 25:
            return "the graphics card is already %d %% busy" % min(loads)
    except Exception:
        pass
    # Another Blender may be open and busy on the processor only (baking, simulating): that is
    # fine. Windows keeps the card's use per program, so ask what the other Blenders do with it.
    script = ("$me=%d; $o=@(Get-Process blender -ErrorAction SilentlyContinue | Where-Object {$_.Id -ne $me}); "
              "if ($o.Count) { $s=(Get-Counter '\\GPU Engine(*)\\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples; "
              "if (-not $s) { 'unknown' } else { foreach ($p in $o) { $id=$p.Id; "
              "$u=($s | Where-Object {$_.InstanceName -like ('pid_' + $id + '_*')} | Measure-Object CookedValue -Sum).Sum; "
              "'use ' + [int]$u } } }") % os.getpid()
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-Command", script],
                             capture_output=True, text=True, timeout=30, creationflags=quiet).stdout
        for line in out.split("\n"):
            line = line.strip()
            if line == "unknown":
                return "another Blender is open and its use of the graphics card cannot be read"
            if line.startswith("use ") and int(line[4:]) > OTHER_BLENDER_LIMIT:
                return "another Blender is using the graphics card (%s %%)" % line[4:]
    except Exception:
        return "another Blender may be open (the check failed)"
    return None


def release_card():
    """Lets go of the copy of the scene that is kept on the graphics card between frames (about
    2.4 GB of its memory), so the card is free for the other project while nothing renders here."""
    bpy.context.scene.render.use_persistent_data = False


def _refuse(note):
    reason = card_in_use()
    if reason:
        with open(note, "w", encoding="utf-8") as f:
            f.write("not started: %s\n" % reason)
        print("RENDER not started:", reason, flush=True)
    return reason


def still(path, percent=100, samples=None, noise=None, force=False):
    """Starts the render and returns at once. When it ends, <path>.txt says how long it took.
    percent = size of the picture, samples = most light samples per pixel, noise = how clean a
    pixel must be before the renderer stops working on it (smaller = cleaner and slower)."""
    sc = bpy.context.scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    note = os.path.splitext(path)[0] + ".txt"
    if os.path.exists(note):
        os.remove(note)
    if not force and _refuse(note):
        return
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


def quality(samples, noise, fast_denoise=False, keep_scene=False, least=0):
    """Sets how much work goes into each picture.
    samples = most light samples per pixel; noise = how clean a pixel must be before the renderer
    moves on (bigger = faster, grainier before denoising); least = samples every pixel gets at
    least, however clean it looks (stops dark areas from being left half-finished, which shows
    as blotches that change from frame to frame); fast_denoise = quicker, rougher clean-up pass;
    keep_scene = keep the loaded scene in the graphics card between frames (for animations)."""
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = noise
    sc.cycles.adaptive_min_samples = least if least else (16 if fast_denoise else 0)
    sc.cycles.use_animated_seed = False      # the same grain pattern on every frame: steadier after clean-up
    sc.cycles.use_denoising = True
    sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    sc.cycles.denoising_prefilter = "FAST" if fast_denoise else "ACCURATE"
    if hasattr(sc.cycles, "denoising_quality"):
        sc.cycles.denoising_quality = "BALANCED" if fast_denoise else "HIGH"
    sc.render.use_persistent_data = keep_scene


STILL = {"samples": 600, "noise": 0.01}
# Timed on the first still's view at 1080x1920 (RTX 3060 Ti, OptiX), scene kept on the card:
#   48 samples, noise 0.10:  7 s     64 samples, noise 0.08:  8 s
#   96 samples, noise 0.05: 12 s    160 samples, noise 0.03: 21 s    (still quality: 100 s)
# DRAFT is for quick looks only: at half size its light beams and haze wobble from frame to
# frame (about 2.3 times the frame-to-frame change of clean frames).
DRAFT = {"samples": 96, "noise": 0.05, "fast_denoise": True, "keep_scene": True}
# Animation settings, measured on frames 73-75 of shot 1 at 1080x1920. "Jumps" is
# steadiness(): the change from frame to frame, as a multiple of the same frames at still quality.
#   256 samples, at least 128, noise 0.012: 45 s per frame, jumps 1.2x
#   176 samples, at least  96, noise 0.015: jumps 1.3-1.4x; its time (aim: about 30 s) is not
#       known yet, because another render was using the card while it was measured
ANIMATION = {"samples": 176, "noise": 0.015, "least": 96, "keep_scene": True}
ANIMATION_STEADIER = {"samples": 256, "noise": 0.012, "least": 128, "keep_scene": True}


def steadiness(folder, first, last):
    """How much the pictures f_<first>..f_<last> in `folder` change from frame to frame in a way
    that smooth motion cannot explain (average over 8x8 pixel blocks, 0 = perfectly steady).
    Compare the number with the same frames rendered at still quality."""
    import numpy as np
    blocks = []
    for f in range(first, last + 1):
        img = bpy.data.images.load(os.path.join(folder, "f_%04d.png" % f))
        w, h = img.size
        px = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
        lum = px.reshape(h, w, 4)[:, :, :3].mean(axis=2)
        blocks.append(lum[:h // 8 * 8, :w // 8 * 8].reshape(h // 8, 8, w // 8, 8).mean(axis=(1, 3)))
    stack = np.stack(blocks)
    return float(np.abs(stack[:-2] - 2.0 * stack[1:-1] + stack[2:]).mean())


_WAITING = []


def clips(jobs, percent=100):
    """Renders several clips one after the other. jobs: [(folder, first, last), ...]. Use it for
    every range that covers more than one shot: Cycles keeps the motion blur it starts a clip with,
    so each shot needs a clip of its own. The last clip of each folder leaves the note done.txt."""
    _WAITING[:] = [(folder, first, last, percent, "done.txt" if folder not in [j[0] for j in jobs[i + 1:]] else "part_%04d.txt" % first)
                   for i, (folder, first, last) in enumerate(jobs)]
    _next()


def _next():
    if _WAITING:
        folder, first, last, percent, note = _WAITING.pop(0)
        clip(folder, first, last, percent, note=note)


def clip(folder, first, last, percent=100, force=False, note="done.txt"):
    """Renders frames `first`..`last` as numbered pictures into `folder`, with the render window
    open. Returns at once; when the last frame is done, the note in the folder says how long it
    took. One shot at a time (see clips)."""
    sc = bpy.context.scene
    os.makedirs(folder, exist_ok=True)
    note = os.path.join(folder, note)
    if os.path.exists(note):
        os.remove(note)
    if not force and _refuse(note):
        _WAITING.clear()
        return
    old = (sc.frame_start, sc.frame_end)
    sc.frame_set(first)                                # the keyed motion blur: what it is now counts for the whole clip
    print("CLIP frames %d to %d, shutter %.2f" % (first, last, sc.render.motion_blur_shutter), flush=True)

    def stopped(*_args):
        _WAITING.clear()
        restore()

    def restore(*_args):
        sc.frame_start, sc.frame_end = old
        for handlers in (bpy.app.handlers.render_complete, bpy.app.handlers.render_cancel):
            for fn in (restore, stopped):
                if fn in handlers:
                    handlers.remove(fn)
        bpy.app.timers.register(_next if _WAITING else release_card, first_interval=4.0)

    sc.frame_start, sc.frame_end = first, last
    sc.render.filepath = os.path.join(folder, "f_")
    sc.render.resolution_percentage = percent
    for handlers, fn in ((bpy.app.handlers.render_complete, _DONE), (bpy.app.handlers.render_cancel, _STOPPED)):
        if fn not in handlers:
            handlers.append(fn)
    bpy.app.handlers.render_complete.append(restore)
    bpy.app.handlers.render_cancel.append(stopped)
    _RUN.update(t0=time.time(), note=note, path=folder)
    with bpy.context.temp_override(**live.view3d_override()):
        bpy.ops.render.render("INVOKE_DEFAULT", animation=True)
    print("RENDER started", folder, "frames", first, "to", last, flush=True)


def video(folder, out_path, fps=30, sound=None, names=None):
    """Joins the numbered pictures in `folder` into one MP4 file (no graphics card needed).
    Done in a throw-away scene, so the real scene is not touched. With `sound` (a wav file as
    long as the pictures) the film gets that sound. `names`: the pictures in the order of the film
    (else all of them, by number)."""
    names = names or sorted(n for n in os.listdir(folder) if n.startswith("f_") and n.endswith(".png"))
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
        if sound:
            editor.strips.new_sound("sound", sound, 2, 1)
        settings = sc.render.image_settings
        if hasattr(settings, "media_type"):
            settings.media_type = "VIDEO"
        settings.file_format = "FFMPEG"
        sc.render.ffmpeg.format = "MPEG4"
        sc.render.ffmpeg.codec = "H264"
        sc.render.ffmpeg.constant_rate_factor = "PERC_LOSSLESS"   # visually lossless
        sc.render.ffmpeg.ffmpeg_preset = "GOOD"
        sc.render.ffmpeg.gopsize = 15
        if sound:
            sc.render.ffmpeg.audio_codec = "AAC"
            sc.render.ffmpeg.audio_bitrate = 256
            sc.render.ffmpeg.audio_mixrate = 48000
            sc.render.ffmpeg.audio_channels = "STEREO"
        sc.render.use_file_extension = False
        sc.render.filepath = out_path
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        bpy.ops.render.render(animation=True, scene=sc.name)
    finally:
        bpy.data.scenes.remove(sc)
    print("VIDEO", out_path, len(names), "frames", flush=True)
    return out_path
