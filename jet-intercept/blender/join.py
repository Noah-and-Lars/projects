"""Joins the rendered frames (f0001.png .. f0630.png) and the sound mix into the finished MP4.
No graphics card needed.

    blender -b --factory-startup -P jet-intercept/blender/join.py -- FRAMES_DIR SOUND.wav OUT.mp4
"""
import os
import sys

import bpy

FPS = 30


def main():
    folder, sound, out_path = sys.argv[sys.argv.index("--") + 1:][:3]
    names = sorted(n for n in os.listdir(folder) if n.startswith("f") and n.endswith(".png") and n[1:5].isdigit())
    if not names:
        sys.exit("no frames in " + folder)
    missing = sorted(set(range(1, int(names[-1][1:5]) + 1)) - {int(n[1:5]) for n in names})
    if missing:
        sys.exit("frames missing: %s" % missing[:20])
    first = bpy.data.images.load(os.path.join(folder, names[0]))
    width, height = first.size
    width, height = width - width % 2, height - height % 2     # H.264 needs even sizes (small test frames can be odd)
    bpy.data.images.remove(first)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.resolution_percentage = 100
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, len(names)
    sc.view_settings.view_transform = "Standard"       # the frames are graded already
    editor = sc.sequence_editor_create()
    strip = editor.strips.new_image("frames", os.path.join(folder, names[0]), 1, 1)
    for n in names[1:]:
        strip.elements.append(n)
    editor.strips.new_sound("sound", sound, 2, 1)
    settings = sc.render.image_settings
    if hasattr(settings, "media_type"):
        settings.media_type = "VIDEO"
    settings.file_format = "FFMPEG"
    ff = sc.render.ffmpeg
    ff.format = "MPEG4"; ff.codec = "H264"
    ff.constant_rate_factor = "PERC_LOSSLESS"; ff.ffmpeg_preset = "GOOD"; ff.gopsize = 15
    ff.audio_codec = "AAC"; ff.audio_bitrate = 256; ff.audio_mixrate = 48000; ff.audio_channels = "STEREO"
    sc.render.use_file_extension = False
    sc.render.filepath = os.path.abspath(out_path)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.render.render(animation=True)
    print("VIDEO", out_path, len(names), "frames")


main()
