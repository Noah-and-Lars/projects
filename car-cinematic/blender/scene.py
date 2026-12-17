"""The build steps of the scene, in order. build.py runs one step per redraw of the window."""
import bpy

import badge
import car
import interior
import live
import outside
import shots
import stage
import warehouse


def look_at_car():
    """Solid viewport (cheap for the graphics card) that shows the textures, framed on the car."""
    ov = live.view3d_override()
    if not ov:
        return
    space = ov["area"].spaces.active
    space.shading.type = "SOLID"
    space.shading.light = "STUDIO"
    space.shading.color_type = "TEXTURE"
    space.clip_start = 0.01
    live.view()


def step_import(o, state, say):
    say("importing the car ...")
    state["car"] = car.import_car(o["models"])
    for ob in bpy.data.objects:
        ob.select_set(False)
    look_at_car()


def step_debrand(o, state, say):
    """Off unless --nobrand is given: the car keeps its badges and logos."""
    if not o.get("nobrand"):
        return
    say("removing badges, logos and names ...")
    for line in car.debrand(state["car"]):
        print("   ", line, flush=True)


def step_lettering(o, state, say):
    say("rebuilding the interior lettering as sharp text ...")
    for part, made, missed in interior.rebuild(state["car"]):
        print("    %s: %d labels, %d spots not found %s" % (part, made, len(missed), missed[:6]), flush=True)


def step_warehouse(o, state, say):
    say("importing the warehouse ...")
    state["warehouse"] = warehouse.import_warehouse(o["models"])
    for ob in bpy.data.objects:
        ob.select_set(False)
    print("    removed wall paintings:", state["warehouse"]["removed"], flush=True)


def step_stage(o, state, say):
    say("parking the car, wet floor, moonlight, haze ...")
    hidden = stage.park_car(state["car"], state["warehouse"])
    print("    put away:", hidden, flush=True)
    stage.fix_warehouse_materials(state["warehouse"])
    stage.shine_car(state["car"])
    for part, (faces, folds) in car.smooth_panels(state["car"]).items():
        print("    smoother %s panels: %d faces before subdividing, %d crisp edges kept" % (part, faces, folds), flush=True)
    if any("Badge" in name for name in state["car"]["body"]):        # not with --nobrand
        fine, off = badge.rebuild(state["car"])
        print("    nose badge rebuilt: %d faces, at most %.2f mm off the model's surface" % (len(fine.data.polygons), off), flush=True)
    state["lights"] = {"moon": stage.moonlight(), "north": stage.north_glow(),
                       "lamp": stage.ceiling_lamp(state["warehouse"]),
                       "head": stage.headlights(state["car"])}
    state["haze"] = stage.haze()
    state["dust"] = stage.dust(state["car"])
    print("    moved out of the big puddle:", stage.clear_puddle(state["warehouse"]), "pieces", flush=True)
    state["camera"] = stage.camera_still()
    stage.render_settings()
    ov = live.view3d_override()
    if ov:
        ov["area"].spaces.active.clip_end = 300.0
        ov["area"].spaces.active.region_3d.view_perspective = "CAMERA"


def step_outside(o, state, say):
    say("opening the barn door: wet yard, fog, rain, lamps ...")
    state["outside"] = outside.build(state["car"], shots.ROAD_SPEED)
    print("    far lights: %d, rain streaks: %d" % (outside.FAR_LIGHTS, len(state["outside"]["rain"].data.polygons) // 2), flush=True)


def step_shots(o, state, say):
    say("setting up the shots ...")
    shots.timeline()
    state["shot1"] = shots.shot1(state)
    print("    shot 1: frames %d to %d, headlights on at frame %d" % (state["shot1"]["frames"] + (state["shot1"]["lights_on"],)), flush=True)
    state["shot2"] = shots.shot2(state)
    print("    shot 2: frames %d to %d, glide along the side" % state["shot2"]["frames"], flush=True)
    state["shot3"] = shots.shot3(state)
    print("    shot 3: frames %d to %d, brake lights on at frame %d" % (state["shot3"]["frames"] + (state["shot3"]["brake"],)), flush=True)
    state["badge"] = shots.badge(state)
    print("    badge: frames %d to %d" % state["badge"]["frames"], flush=True)
    state["ignition"] = shots.ignition(state)
    print("    ignition: frames %d to %d, instruments on at frame %d" % (state["ignition"]["frames"] + (state["ignition"]["on"],)), flush=True)
    for tag in (("shot4a", "shot4b", "shot5") if shots.DRIVING else ("exhaust" if shots.EXHAUST_SHOT else "front", "rear")) + ("shot6",):
        state[tag] = getattr(shots, tag)(state)
        print("    %s: frames %d to %d" % ((tag,) + state[tag]["frames"]), flush=True)
    state["loop"] = shots.loop(state)
    print("    loop: frames %d to %d, runs on into frame 0" % state["loop"]["frames"], flush=True)
    bpy.context.scene.frame_set(0)
    ov = live.view3d_override()
    if ov:
        ov["area"].spaces.active.region_3d.view_perspective = "CAMERA"


STEPS = [step_import, step_debrand, step_lettering, step_warehouse, step_stage, step_outside, step_shots]
