"""PNG renders -> WebP for the site. Piece portraits are cropped tight around the piece so they read at icon size."""
import glob, os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'assets')
for f in sorted(glob.glob('/tmp/gambit-render/*.png')):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGB')
    if name.startswith('piece-'):
        # bounding box of everything brighter than the backdrop (the piece and its reflection)
        g = im.convert('L').point(lambda v: 255 if v > 38 else 0)
        x0, y0, x1, y1 = g.getbbox()
        h = y1 - y0
        cx = (x0 + x1) / 2
        top = max(0, y0 - h * 0.1)
        side = min(im.height - top, h * 1.12)
        box = (int(cx - side / 2), int(top), int(cx + side / 2), int(top + side))
        im = im.crop(box).resize((320, 320), Image.LANCZOS)
    im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=84, method=6)
    print('webp', name, im.size)
