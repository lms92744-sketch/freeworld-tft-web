import json, os, sys, math
from PIL import Image
DATA, OUT = sys.argv[1], sys.argv[2]
d = json.load(open(os.path.join(DATA, 'data.json')))
CELL, COLS = 72, 20
RAR = {'silver': ((0x1B,0x33,0x54),(0xE4,0xF0,0xFF)), 'gold': ((0x3D,0x2E,0x05),(0xFF,0xD2,0x7A)), 'prismatic': ((0x4A,0x2B,0xB0),(0xFF,0xE6,0xFF))}
def recolor(im, rarity):
    dark, light = RAR[rarity]
    im = im.convert('RGBA'); px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0: continue
            l = min(1.0, (0.3*r + 0.59*g + 0.11*b) / 255 * 1.6)
            px[x, y] = (int(dark[0]+(light[0]-dark[0])*l), int(dark[1]+(light[1]-dark[1])*l), int(dark[2]+(light[2]-dark[2])*l), a)
    return im
sheets = {'u': list(d['units'].keys()), 'i': list(d['items'].keys()), 't': list(d['traits'].keys()), 'a': list(d['augs'].keys())}
idx = {}
meta = {'cell': CELL, 'cols': COLS, 'rows': {}, 'map': {}}
for t, keys in sheets.items():
    keys = sorted(set(keys))
    rows = math.ceil(len(keys) / COLS)
    sheet = Image.new('RGBA', (COLS*CELL, rows*CELL), (0,0,0,0))
    m = {}
    for i, k in enumerate(keys):
        p = os.path.join(DATA, 'icons', t, k.lower() + '.webp')
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGBA')
        if t == 'a':
            r = d['augs'][k].get('r')
            if r in RAR: im = recolor(im, r)
        if im.size != (CELL, CELL): im = im.resize((CELL, CELL), Image.LANCZOS)
        sheet.paste(im, ((i % COLS)*CELL, (i // COLS)*CELL))
        m[k] = i
    sheet.save(os.path.join(OUT, f'sprite_{t}.webp'), 'WEBP', quality=82, method=6)
    meta['rows'][t] = rows; meta['map'][t] = m
    print(t, len(keys), 'icons', rows, 'rows', os.path.getsize(os.path.join(OUT, f'sprite_{t}.webp'))//1024, 'KB')
json.dump(meta, open(os.path.join(OUT, 'sprites.json'), 'w'), ensure_ascii=False, separators=(',',':'))
print('sprites.json', os.path.getsize(os.path.join(OUT, 'sprites.json'))//1024, 'KB')
