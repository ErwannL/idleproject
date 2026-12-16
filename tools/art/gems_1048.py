# v10.48 (audit v10.47, n° 17) : progression lisible des icônes de gemmes (1 cristal → amas → tas → gros tas → coffret → écrin doré).
# Usage : python3 tools/art/gems_1048.py . (les icônes v10.47 sont gardées dans assets/ui/shop/_variantes/)
import sys, colorsys
from PIL import Image, ImageDraw
import numpy as np
R = sys.argv[1]; S = f'{R}/assets/ui/shop'
OUT = (20, 39, 110, 255); D = (3, 136, 252, 255); M = (2, 189, 248, 255); L = (71, 250, 254, 255); W = (190, 252, 255, 255); B = (4, 95, 187, 255)
ROCK = (54, 50, 92, 255); ROCK2 = (102, 96, 130, 255); DARK = (15, 20, 16, 255)

def crystal(draw, cx, base, w, h, tilt=0):
    """Prisme pixel : pointe, 2 faces (gauche claire, droite foncée), contour."""
    hw = w // 2; top = base - h; tip = top - hw
    left = [(cx - hw, base), (cx - hw, top), (cx + tilt, tip), (cx + tilt, base + 1)]
    right = [(cx + tilt, base + 1), (cx + tilt, tip), (cx + hw, top), (cx + hw, base)]
    draw.polygon(left, fill=L); draw.polygon(right, fill=D)
    draw.polygon([(cx - hw + 2, base - 2), (cx - hw + 2, top + 1), (cx + tilt - 1, tip + 4), (cx + tilt - 1, base - 1)], fill=M)
    draw.line([(cx - hw + 2, top + 2), (cx - hw + 2, base - 4)], fill=W)
    draw.polygon(left[:3] + right[2:], outline=OUT)
    draw.line([(cx - hw, base), (cx + hw, base)], fill=OUT)
    draw.line([(cx + tilt, tip), (cx + tilt, base)], fill=B)

def single():
    g = Image.new('RGBA', (46, 43), (0, 0, 0, 0)); d = ImageDraw.Draw(g)
    d.ellipse([8, 34, 38, 42], fill=ROCK); d.ellipse([10, 34, 36, 40], fill=ROCK2)
    crystal(d, 23, 37, 20, 18, tilt=1)
    d.point([(30, 38), (15, 38)], fill=L); d.point([(12, 5), (35, 9), (34, 10), (36, 10), (35, 11)], fill=W)
    big = g.resize((92, 86), Image.NEAREST)
    return big

def recolor(path, hue_from, hue_to, width):
    im = Image.open(path).convert('RGBA'); a = np.array(im).astype(float) / 255
    out = a.copy()
    for y in range(a.shape[0]):
        for x in range(a.shape[1]):
            r, g, b, al = a[y, x]
            if al == 0: continue
            h, s, v = colorsys.rgb_to_hsv(r, g, b)
            dh = min(abs(h - hue_from), 1 - abs(h - hue_from))
            if dh < width and s > 0.25:
                nr, ng, nb = colorsys.hsv_to_rgb(hue_to, min(1, s * 1.35), min(1, v * 1.02))
                out[y, x, :3] = (nr, ng, nb)
    return Image.fromarray((out * 255).round().astype('uint8'), 'RGBA')

def ecrin():
    im = recolor(f'{S}/pet_pack_premium.png', 0.38, 0.56, 0.10)
    # L'emblème (patte de familier) est remplacé par un cristal sur fond sombre.
    a = np.array(im); h, w = a.shape[:2]
    g = Image.new('RGBA', (46, 43), (0, 0, 0, 0)); d = ImageDraw.Draw(g); crystal(d, 23, 40, 20, 18, tilt=1)
    gem = g.crop((12, 8, 35, 42)).resize((19, 28), Image.NEAREST)
    x0, y0, x1, y1 = 26, 64, 57, 94
    reg = a[y0:y1, x0:x1].astype(float) / 255
    paw = np.zeros(reg.shape[:2], bool)
    for y in range(reg.shape[0]):
        for x in range(reg.shape[1]):
            r, gg, b, al = reg[y, x]
            hh, ss, vv = colorsys.rgb_to_hsv(r, gg, b)
            paw[y, x] = al > 0 and ss > 0.3 and 0.1 < hh < 0.32 and vv > 0.45
    fill = np.median(a[y0:y1, x0:x1][~paw & (a[y0:y1, x0:x1][..., 3] > 0)][:, :3], axis=0).astype('uint8')
    a[y0:y1, x0:x1][paw, :3] = fill
    out = Image.fromarray(a, 'RGBA')
    out.alpha_composite(gem, (41 - 9, 79 - 15))
    return out

def small(big, ref):
    w, h = Image.open(ref).size
    return big.resize((w, h), Image.LANCZOS)

if __name__ == '__main__':
    import os, shutil
    var = f'{R}/assets/ui/shop/_variantes'; os.makedirs(var, exist_ok=True)
    for n in ['mini', 'discovery', 'small', 'medium', 'large', 'premium']:
        for suf in ['', '_s']:
            src = f'{S}/crystal_{n}{suf}.png'; dst = f'{var}/crystal_{n}{suf}-v10.47.png'
            if not os.path.exists(dst): shutil.copy(src, dst)
    v = lambda n, suf='': f'{var}/crystal_{n}{suf}-v10.47.png'
    plan = {
        'mini': single(),                                                # 1 cristal
        'discovery': Image.open(v('mini')).convert('RGBA'),               # petit amas
        'small': Image.open(v('medium')).convert('RGBA'),                 # tas
        'medium': Image.open(v('premium')).convert('RGBA'),               # gros tas
        'large': recolor(f'{S}/hero_ticket_III.png', 0.78, 0.56, 0.12),   # coffret (gemmes bleues)
        'premium': ecrin(),                                              # écrin doré (gemmes bleues)
    }
    for n, img in plan.items():
        img.save(f'{S}/crystal_{n}.png')
        small(img, v(n, '_s')).save(f'{S}/crystal_{n}_s.png')
    print('ok')
