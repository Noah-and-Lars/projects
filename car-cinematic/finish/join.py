"""Makes the finished video out of the rendered clips, in one go:

    1. checks that every picture of the edit list is there and whole (stops if not)
    2. gives the new pictures the finishing look (finish.py); ones already done are kept
    3. calculates the sound bed (../sound/make_sound.py)
    4. joins pictures and sound into one MP4: opens Blender's window for this and closes it again
    5. checks the MP4: number of pictures, size, length, sound

Run it with the Python that comes with Blender (it has numpy):
    <blender folder>/5.2/python/bin/python.exe join.py --out <render folder>
    ... join.py --out <render folder> --check       only step 1: says what is still missing
    ... join.py --list                              prints the edit list with frames and times

--out can also come from the environment variable CAR_RENDERS. Nothing is rendered here, but step 4
opens Blender and step 2 works the processor hard, so do not run it while the computer is needed.
"""
import argparse
import os
import re
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from edit import BEATS, BPM, FPS, SHOTS, cuts, drop, film_order, frame, off_kick, picture_name, pictures, total

BLENDER_DIR = os.path.join(HERE, "..", "blender")
SOUND_SCRIPT = os.path.join(HERE, "..", "sound", "make_sound.py")

WIDTH, HEIGHT = 1080, 1920


def whole_png(path):
    """Is this a complete picture of the right size? (A stopped render can leave half a file.)"""
    try:
        with open(path, "rb") as f:
            head = f.read(24)
            f.seek(-12, os.SEEK_END)
            tail = f.read()
        return (head[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", head[16:24]) == (WIDTH, HEIGHT)
                and tail[4:8] == b"IEND")
    except (OSError, struct.error):
        return False


def spans(frames):
    """[1, 2, 3, 7] -> "1-3, 7" """
    out = []
    for f in frames:
        if out and f == out[-1][1] + 1:
            out[-1][1] = f
        else:
            out.append([f, f])
    return ", ".join("%d" % a if a == b else "%d-%d" % (a, b) for a, b in out)


def same_bpm():
    for path in (os.path.join(BLENDER_DIR, "shots.py"), os.path.join(HERE, "finish.py")):
        with open(path, encoding="utf-8") as f:
            found = re.search(r"^BPM(?:, FPS)? = ([\d.]+)", f.read(), re.M)
        if not found or float(found.group(1)) != BPM:
            sys.exit("BPM in %s is not %g as it is here: make them the same" % (os.path.basename(path), BPM))


def show_list():
    print("%-28s %-15s %-9s %7s   %-15s %s" % ("shot", "seconds", "pictures", "count", "clip folder", "its cut is ... pictures off a kick"))
    for key, first, count, place in cuts():
        print("%-28s %-15s %-9s %7d   %-15s %+.1f" % (SHOTS[key][0], "%.2f-%.2f" % (place / FPS, (place + count) / FPS),
                                                     "%d-%d" % (first, pictures(key)[-1]), count, SHOTS[key][3], off_kick(place)))
    print("total: %d frames, %.2f s; the end is %+.1f pictures off a kick; the dashboard lights up at %.2f s, on a beat" % (total(), total() / FPS, off_kick(total()), drop() / FPS))


def sources(clips):
    """The file of every frame of the video, and a report of what is missing."""
    files, complete = {}, True
    for name, a, b, folder, _ in SHOTS.values():
        missing = []
        for f in range(frame(a), frame(b)):
            path = os.path.join(clips, folder, "f_%04d.png" % f)
            if whole_png(path):
                files[f] = path
            else:
                missing.append(f)
        complete = complete and not missing
        print("  %-28s %s" % (name, "complete" if not missing else "MISSING in %s: %s" % (folder, spans(missing))))
    return files, complete


def grade(files, film):
    """Finishes the pictures that have no finished version yet, or whose render is newer than it."""
    todo = {}
    for f, path in files.items():
        done = os.path.join(film, "f_%04d.png" % f)
        if not whole_png(done) or os.path.getmtime(done) < os.path.getmtime(path):
            todo.setdefault(os.path.dirname(path), []).append(f)
    for folder, frames in todo.items():
        print("finishing look: %s, %s" % (os.path.basename(folder), spans(frames)), flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, "finish.py"), "--again",
                        "--frames", ",".join(map(str, frames)), film, folder], check=True)
    between = [(name, p) for name in SHOTS for p in pictures(name) if p != int(p)]      # stretches shown slower: mixed pictures
    if between:
        import finish
        for name, p in between:
            done, sources_ = os.path.join(film, picture_name(p)), [files[int(p)], files[int(p) + 1]]
            if not whole_png(done) or os.path.getmtime(done) < max(os.path.getmtime(x) for x in sources_):
                finish.mixed(os.path.dirname(sources_[0]), p, done)
        print("mixed pictures: %d" % len(between), flush=True)
    wrong = [f for f in files if not whole_png(os.path.join(film, "f_%04d.png" % f))]
    wrong += [p for _, p in between if not whole_png(os.path.join(film, picture_name(p)))]
    extra = [n for n in os.listdir(film) if n.startswith("f_") and n.endswith(".png")
             and (not n[2:-4].isdigit() or int(n[2:-4]) not in files)]
    if wrong or extra:
        sys.exit("finished pictures not right: missing %s; do not belong there: %s" % (spans(wrong) or "none", extra or "none"))


def boxes(data, start, end):
    """The parts of an MP4 file: (name, where its content starts, where it ends)."""
    while start + 8 <= end:
        size, name = struct.unpack(">I4s", data[start:start + 8])
        head = 8
        if size == 1:
            size, head = struct.unpack(">Q", data[start + 8:start + 16])[0], 16
        elif size == 0:
            size = end - start
        if size < head:
            return
        yield name, start + head, start + size
        start += size


def inside(data, where, *path):
    for name in path:
        where = next(((a, b) for n, a, b in boxes(data, *where) if n == name), None)
        if where is None:
            return None
    return where


def movie_facts(path):
    """{"vide": {...}, "soun": {...}}: seconds and number of samples (pictures) of each track."""
    with open(path, "rb") as f:
        data = f.read()
    moov, out = inside(data, (0, len(data)), b"moov"), {}
    if moov is None:
        sys.exit("the MP4 is not complete: " + path)
    for name, a, b in boxes(data, *moov):
        if name != b"trak":
            continue
        kind = data[inside(data, (a, b), b"mdia", b"hdlr")[0] + 8:][:4].decode("ascii")
        m = inside(data, (a, b), b"mdia", b"mdhd")[0]
        rate, length = struct.unpack(">IQ", data[m + 20:m + 32]) if data[m] == 1 else struct.unpack(">II", data[m + 12:m + 20])
        s = inside(data, (a, b), b"mdia", b"minf", b"stbl", b"stsz")[0]
        k = inside(data, (a, b), b"tkhd")[1]
        out[kind] = {"seconds": length / rate, "samples": struct.unpack(">I", data[s + 8:s + 12])[0],
                     "size": tuple(v >> 16 for v in struct.unpack(">II", data[k - 8:k]))}
    return out


def check_movie(path):
    facts = movie_facts(path)
    print("video file:", facts)
    v, s, wanted = facts.get("vide"), facts.get("soun"), total()
    problems = []
    if not v or v["samples"] != wanted or v["size"] != (WIDTH, HEIGHT) or abs(v["seconds"] - wanted / FPS) > 0.02:
        problems.append("pictures")
    if not s or abs(s["seconds"] - wanted / FPS) > 0.1:
        problems.append("sound")
    if problems:
        sys.exit("the video is NOT right: " + " and ".join(problems))
    print("the video is right: %d pictures, %.2f s, with sound: %s" % (wanted, wanted / FPS, path))


def inside_blender(film, target, sound):
    """Step 4, run by Blender itself."""
    import bpy
    sys.path.insert(0, os.path.abspath(BLENDER_DIR))
    import shoot
    shoot.video(film, target, fps=FPS, sound=sound, names=[picture_name(p) for p in film_order()])
    bpy.app.timers.register(lambda: bpy.ops.wm.quit_blender() and None, first_interval=1.0)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", default=os.environ.get("CAR_RENDERS"))
    p.add_argument("--blender", default=os.path.join(os.path.dirname(sys.executable), "..", "..", "..", "blender.exe"))
    p.add_argument("--name", default="car_cinematic_full.mp4")
    p.add_argument("--check", action="store_true")
    p.add_argument("--pictures", action="store_true", help="finished pictures and sound only: no Blender, no video")
    p.add_argument("--list", action="store_true")
    a = p.parse_args()
    same_bpm()
    if a.list:
        return show_list()
    if not a.out:
        sys.exit("say where the renders are: --out <render folder>")
    files, complete = sources(os.path.join(a.out, "clips"))
    print("%d of %d rendered pictures are there; the video shows %d of them" % (len(files), frame(BEATS), total()))
    if a.check:
        return
    if not complete:
        sys.exit("not joined: pictures are missing")
    if not os.path.exists(a.blender):
        sys.exit("Blender not found, say where it is: --blender <path of blender.exe>")
    film, sound = os.path.join(a.out, "film"), os.path.join(a.out, "sound", "bed.wav")
    target = os.path.abspath(os.path.join(a.out, a.name))
    os.makedirs(film, exist_ok=True)
    os.makedirs(os.path.dirname(sound), exist_ok=True)
    grade(files, film)
    subprocess.run([sys.executable, SOUND_SCRIPT, sound], check=True)
    if a.pictures:
        with open(os.path.join(a.out, "film_order.txt"), "w", encoding="utf-8") as f:       # for a tool other than Blender to join them
            f.write("".join(os.path.abspath(os.path.join(film, picture_name(p))) + "\n" for p in film_order()))
        return print("pictures and sound are ready; the order of the pictures is in film_order.txt")
    if os.path.exists(target):
        os.remove(target)                                   # an old video must not pass for the new one
    subprocess.run([a.blender, "--factory-startup", "--python-exit-code", "1", "--python", os.path.abspath(__file__), "--",
                    os.path.abspath(film), target, os.path.abspath(sound)], check=True)
    check_movie(target)


if __name__ == "__main__":
    if "--" in sys.argv:                                    # only Blender's own command line has it (step 4)
        inside_blender(*sys.argv[sys.argv.index("--") + 1:])
    else:
        main()
