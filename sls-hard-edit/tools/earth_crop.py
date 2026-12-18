"""Cuts the launch region out of NASA's 90 x 90 degree "B1" tiles (0-90 N, 90 W-0), so the Earth in
the space shots gets real imagery without loading whole tiles onto the graphics card.

    blender -b -P tools\\earth_crop.py -- MAPS_DIR

MAPS_DIR holds the three downloaded tiles (see README, "The Earth"); the crops are written next
to them as earth_color.jpg, earth_night.jpg and earth_height.png, covering EARTH_REGION.
"""
import os, sys
import OpenImageIO as oiio

# (west, east, south, north) in degrees: everything the cameras of part 3 can see out to the
# horizon from 46 km up over the Florida coast (keep in step with space.EARTH_REGION)
REGION = (-90.0, -66.0, 16.0, 42.0)
TILES = {   # name in the folder -> (crop name, format)
    "world.topo.bathy.200412.3x21600x21600.B1.jpg": ("earth_color.jpg", "jpg"),
    "BlackMarble_2016_B1.jpg": ("earth_night.jpg", "jpg"),
    "gebco_08_rev_elev_B1_grey_geo.jpg": ("earth_height.png", "png"),
}

d = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
w, e, s, n = REGION
for src, (dst, kind) in TILES.items():
    buf = oiio.ImageBuf(os.path.join(d, src))
    W, H = buf.spec().width, buf.spec().height
    px = W / 90.0                                   # pixels a degree (the tile spans 90 W-0 and 90 N-0)
    roi = oiio.ROI(int(round((w + 90.0) * px)), int(round((e + 90.0) * px)),
                   int(round((90.0 - n) * px)), int(round((90.0 - s) * px)))
    out = oiio.ImageBufAlgo.cut(buf, roi)
    if kind == "png":
        out = oiio.ImageBufAlgo.channels(out, (0,))  # grey: one channel
    else:
        out.specmod().attribute("Compression", "jpeg:94")
    out.write(os.path.join(d, dst))
    print(f"CROP {dst} {out.spec().width} x {out.spec().height} from {W} x {H}")
