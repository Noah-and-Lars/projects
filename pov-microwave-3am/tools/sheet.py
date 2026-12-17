# Lays pictures side by side with their names underneath (a contact sheet).
#   python3 tools/sheet.py out/sheet.jpg out/stills/*.png        (any number of pictures)
#   COLS=6 W=270 python3 tools/sheet.py ...
import os, sys
from PIL import Image, ImageDraw, ImageFont
dst, files = sys.argv[1], sys.argv[2:]
cols, w = int(os.environ.get('COLS', 6)), int(os.environ.get('W', 270))
h = w * 16 // 9
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * (h + 24)), '#15151c')
d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('DejaVuSans.ttf', 14)
except OSError: font = ImageFont.load_default()
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS)
    x, y = (i % cols) * w, (i // cols) * (h + 24)
    sheet.paste(im, (x, y))
    d.text((x + 4, y + h + 4), os.path.splitext(os.path.basename(f))[0][:34], fill='#e8e8f0', font=font)
sheet.save(dst, quality=88)
print('wrote', dst, sheet.size)
