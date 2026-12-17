"""Joins rendered frames into an MP4 with Blender's own encoder (no extra programs needed).

    blender -b -P tools\\encode.py -- FRAMES_DIR OUT.mp4 [fps] [quality]

Takes every .png in FRAMES_DIR in name order. H.264 at near-lossless quality, a key frame every
12 frames and no B-frames (so it plays and scrubs cleanly in any player), no sound.
quality is a Blender CRF name (default PERC_LOSSLESS); HIGH makes a smaller copy for sending.
"""
import bpy, os, sys

a = sys.argv[sys.argv.index("--") + 1:]
src, out = os.path.abspath(a[0]), os.path.abspath(a[1])
fps = int(a[2]) if len(a) > 2 else 30
crf = a[3] if len(a) > 3 else "PERC_LOSSLESS"
files = sorted(f for f in os.listdir(src) if f.lower().endswith(".png"))
if not files:
    sys.exit("No .png frames in " + src)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
img = bpy.data.images.load(os.path.join(src, files[0]))
sc.render.resolution_x, sc.render.resolution_y = img.size
sc.render.resolution_percentage = 100
sc.render.fps = fps
sc.frame_start, sc.frame_end = 1, len(files)

se = sc.sequence_editor_create()
strips = se.strips if hasattr(se, "strips") else se.sequences        # the name changed in Blender 4.4
strip = strips.new_image("frames", os.path.join(src, files[0]), 1, 1)
for f in files[1:]:
    strip.elements.append(f)

sc.view_settings.view_transform = "Standard"      # the frames already have their final colours
try:
    sc.render.image_settings.media_type = "VIDEO"  # Blender 5
except Exception:
    pass
sc.render.image_settings.file_format = "FFMPEG"
sc.render.ffmpeg.format = "MPEG4"
sc.render.ffmpeg.codec = "H264"
sc.render.ffmpeg.constant_rate_factor = crf
sc.render.ffmpeg.ffmpeg_preset = "BEST"
sc.render.ffmpeg.gopsize = 12
sc.render.ffmpeg.use_max_b_frames = True
sc.render.ffmpeg.max_b_frames = 0
sc.render.ffmpeg.audio_codec = "NONE"
sc.render.filepath = out
bpy.ops.render.render(animation=True)
print("ENCODED", len(files), "frames at", fps, "fps ->", out)
