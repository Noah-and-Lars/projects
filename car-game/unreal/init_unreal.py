"""Live link: runs .py files dropped in the jobs folder, one at a time, and writes the answer next to them."""
import unreal, os, io, time, traceback, contextlib
JOBS = os.environ["CARGAME_DIR"] + r"\unreal\jobs"
_ns = {"unreal": unreal, "__name__": "jobs"}
_t = [0.0]
def _tick(dt):
    if time.time() - _t[0] < 0.3 or not os.path.isdir(JOBS): return
    _t[0] = time.time()
    for f in sorted(os.listdir(JOBS)):
        if not f.endswith(".py"): continue
        p = os.path.join(JOBS, f); code = open(p, encoding="utf-8").read(); os.remove(p)
        b = io.StringIO(); s = time.time()
        with contextlib.redirect_stdout(b):
            try: exec(compile(code, f, "exec"), _ns); print("\n[OK %.1fs]" % (time.time() - s))
            except Exception: print(traceback.format_exc()); print("[ERROR]")
        with open(p[:-3] + ".part", "w", encoding="utf-8") as h: h.write(b.getvalue())
        os.replace(p[:-3] + ".part", p[:-3] + ".out")
        return
_t[0] = time.time() + 8          # let the editor finish starting
if " -game" not in unreal.SystemLibrary.get_command_line().lower():   # never inside the game itself
    unreal.register_slate_post_tick_callback(_tick)
    unreal.log("Live link ready: " + JOBS)
