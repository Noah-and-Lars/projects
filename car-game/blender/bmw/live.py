"""Keeps a normal Blender window open and runs job files dropped in jobs/ (one at a time), so the work can be watched."""
import bpy, os, sys, io, time, traceback, contextlib
ROOT = os.environ["CARGAME_DIR"]  # work folder outside the repo
JOBS = os.path.join(ROOT, "jobs")
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
sys.dont_write_bytecode = True
NS = {"bpy": bpy, "ROOT": ROOT, "__name__": "job"}

def tick():
    for f in sorted(os.listdir(JOBS)):
        if not f.endswith(".py"): continue
        p = os.path.join(JOBS, f); src = open(p, encoding="utf-8").read()
        os.replace(p, p + ".running")
        buf = io.StringIO(); t = time.time(); ok = True
        with contextlib.redirect_stdout(buf):
            try: exec(compile(src, f, "exec"), NS)
            except BaseException: ok = False; buf.write(traceback.format_exc())
        with open(p + ".tmp", "w", encoding="utf-8") as o:
            o.write(buf.getvalue() + f"\n[{'OK' if ok else 'FAILED'} {time.time()-t:.1f}s]\n")
        os.replace(p + ".tmp", p[:-3] + ".out"); os.remove(p + ".running")
        break
    return 0.5
bpy.app.timers.register(tick, first_interval=1.0, persistent=True)
