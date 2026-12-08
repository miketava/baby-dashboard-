"""Builds every CribSheets icon from the brand mark in tools/brand_mark.py (moon + sheet).
Usage (repo root): python tools/make-icons.py      needs rsvg-convert (librsvg) and Pillow
Writes: brand/*.svg, icon-192/512/maskable.png, apple-touch-icon.png, favicon.svg, favicon-32.png,
and, when an android/ folder exists, the launcher icons (legacy, round, adaptive foreground) and splash screens."""
import os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brand_mark import mark, NAVY
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = tempfile.mkdtemp()
os.makedirs(os.path.join(ROOT, 'brand'), exist_ok=True)

def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as f: f.write(text + '\n')

def png(svg, out, w, h=None):
    src = os.path.join(TMP, 'x.svg')
    with open(src, 'w', encoding='utf-8') as f: f.write(svg)
    subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h or w), src, '-o', out], check=True)

ANY = mark(NAVY, 'square', 1.15)            # full-bleed square: browsers, iOS and old Android round/crop it themselves
MASK = mark(NAVY, 'square', 1.0)            # maskable: the mark stays inside the 80 % safe circle
ROUND = mark(NAVY, 'circle', 1.05)
FG = mark(None, scale=0.92)                 # adaptive foreground: inside the 66/108 safe zone
FAV = mark(NAVY, 'rounded', 1.4, simple=True, ident='fv')
write('brand/icon-master.svg', mark(NAVY, 'square', 1.0))
write('brand/logo.svg', mark(None, scale=1.55, simple=True, ident='@@'))   # inlined in the page; @@ = per-copy id prefix
write('favicon.svg', FAV)

png(ANY, os.path.join(ROOT, 'icon-512.png'), 512)
png(ANY, os.path.join(ROOT, 'icon-192.png'), 192)
png(MASK, os.path.join(ROOT, 'icon-maskable.png'), 512)
png(ANY, os.path.join(ROOT, 'apple-touch-icon.png'), 180)
png(FAV, os.path.join(ROOT, 'favicon-32.png'), 32)

res = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
if os.path.isdir(res):
    for d, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        folder = os.path.join(res, f'mipmap-{d}')
        png(ANY, os.path.join(folder, 'ic_launcher.png'), int(48 * k))
        png(ROUND, os.path.join(folder, 'ic_launcher_round.png'), int(48 * k))
        png(FG, os.path.join(folder, 'ic_launcher_foreground.png'), int(108 * k))
    big = os.path.join(TMP, 'mark.png'); png(mark(None, scale=1.0), big, 2048)
    m0 = Image.open(big).convert('RGBA')
    for folder in sorted(os.listdir(res)):
        p = os.path.join(res, folder, 'splash.png')
        if not os.path.exists(p): continue
        w, h = Image.open(p).size
        im = Image.new('RGBA', (w, h), NAVY); s = int(min(w, h) * 0.75)
        im.alpha_composite(m0.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2))
        im.convert('RGB').save(p)
print('icons written')
