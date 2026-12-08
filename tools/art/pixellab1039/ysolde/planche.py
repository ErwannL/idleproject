"""v10.39.0 (partie C) : planche avant / après tirée des captures du vrai jeu (capture.mjs avant|apres).
  python3 -I tools/art/pixellab1039/ysolde/planche.py [dossier des captures]
Rangées : fiche Compagnons PC 1920×1080 (Ysolde, Nouki ; niveau 1 et 20), téléphone 347×768, page du Festival.
Colonne de gauche = avant, de droite = après."""
import os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '_prompt-v10.39', 'captures', 'compagnons-ysolde-nouki')
ROWS = []
for cid in ('aurora_blade', 'snow_hunter'):
    for lv in (1, 20):
        ROWS.append((f'PC 1920 : {cid} niveau {lv}', f'compagnons-{cid}-nv{lv}-1920x1080.png', (1360, 190, 1850, 400)))
for cid in ('aurora_blade', 'snow_hunter'):
    ROWS.append((f'telephone 347 : {cid} niveau 20', f'compagnons-{cid}-nv20-347x768.png', (0, 180, 347, 350)))
ROWS.append(('PC 1920 : page du Festival', 'festival-1920x1080.png', (20, 95, 655, 715)))
ROWS.append(('telephone 347 : page du Festival', 'festival-347x768.png', (0, 110, 347, 375)))

tiles = []
for lab, f, box in ROWS:
    a = Image.open(os.path.join(D, 'avant-' + f)).convert('RGB').crop(box)
    b = Image.open(os.path.join(D, 'apres-' + f)).convert('RGB').crop(box)
    k = min(1.0, 420 / a.height)
    if k < 1: a, b = (i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS) for i in (a, b))
    tiles.append((lab, a, b))
W = max(a.width + b.width for _, a, b in tiles) + 60
H = sum(a.height + 30 for _, a, _ in tiles) + 40
out = Image.new('RGB', (W, H), (30, 33, 45)); dr = ImageDraw.Draw(out); y = 10
dr.text((20, y), 'AVANT', fill=(255, 200, 120)); dr.text((W // 2, y), 'APRES', fill=(140, 255, 200)); y += 20
for lab, a, b in tiles:
    dr.text((20, y), lab, fill=(255, 255, 255)); y += 16
    out.paste(a, (20, y)); out.paste(b, (40 + a.width, y)); y += a.height + 14
out.save(os.path.join(D, 'planche-avant-apres.png')); print(os.path.join(D, 'planche-avant-apres.png'), out.size)
