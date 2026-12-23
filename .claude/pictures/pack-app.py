# Turns the rendered pictures into the files the app uses: python pack-app.py
import os
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = HERE + '/out/app/'; OUT = HERE + '/../../pantrypal/pantrypal/assets/app/'
os.makedirs(OUT + 'jars', exist_ok=True); JARS = ['pasta', 'tomato', 'oats', 'beans', 'rice']; REST = ['flour', 'granola', 'sugar', 'eggs', 'spinach']
def get(name):
    return Image.open(f'{SRC}{name}.png').convert('RGB') if os.path.exists(f'{SRC}{name}.png') else None
# One sheet with every jar at every level: cells of 168 x 204, a jar per row, six levels across
CW, CH = 168, 204; sheet = Image.new('RGB', (CW * 6, CH * 6), (180, 190, 176)); there = 0
def cell(im, col, row, top=0.0, zoom=1.0):
    global there
    w, h = im.size; ch = h * zoom; cw = ch * CW / CH; x = (w - cw) / 2; y = (h - ch) * top
    sheet.paste(im.resize((CW, CH), Image.LANCZOS, box=(x, y, x + cw, y + ch)).filter(ImageFilter.UnsharpMask(0.8, 60, 2)), (col * CW, row * CH)); there += 1
for r, id in enumerate(JARS):
    for L in range(6):
        im = get(f'jar-{id}-{L}')
        if im: cell(im, L, r); im.resize((720, 589), Image.LANCZOS).crop((0, 14, 720, 574)).save(f'{OUT}jars/{id}-{L}.webp', quality=80, method=6)
for c, id in enumerate(REST):
    im = get(f'jar-{id}')
    if im:
        cell(im, c, 5, 1.0 if id in ('eggs', 'spinach') else 0.0, 0.92 if id in ('eggs', 'spinach') else 1.0)
        if c < 3: im.resize((720, 589), Image.LANCZOS).crop((0, 14, 720, 574)).save(f'{OUT}jars/{id}.webp', quality=80, method=6)
sheet.save(OUT + 'food.webp', quality=80, method=6)
for id in ['pasta', 'bowls', 'soup', 'rice', 'oats']:
    im = get(f'meal-{id}')
    if im: im.resize((840, 630), Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.8, 40, 2)).save(f'{OUT}{id}.webp', quality=80, method=6)
print(there, 'of 35 pictures;', round(sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs) / 1024), 'KB in all;', round(os.path.getsize(OUT + 'food.webp') / 1024), 'KB sheet')
