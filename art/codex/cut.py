# 執行：python art/codex/cut.py — 把 art/codex/raw/ 的 Codex 原圖去背、縮成遊戲大小，存到 art/game/
# 村民圖：頭髮（青色）存成灰階、透明度 254；衣服（綠色）存成灰階、透明度 253；遊戲載入時再換成隨機顏色。
import os, sys, colorsys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RAW, OUT = os.path.join(HERE, 'raw'), os.path.join(HERE, '..', 'game')
os.makedirs(OUT, exist_ok=True)

def key(im):  # 洋紅底與洋紅雜邊變透明
    im = im.convert('RGBA')
    im.putdata([(0, 0, 0, 0) if (r > 130 and b > 130 and g < 140 and r - g > 60 and b - g > 60) else (r, g, b, a) for r, g, b, a in im.getdata()])
    return im

def cells(im, cols, rows, inset=0):
    w, h = im.width / cols, im.height / rows
    return [[im.crop((int(c * w) + inset, int(r * h) + inset, int((c + 1) * w) - inset, int((r + 1) * h) - inset)) for c in range(cols)] for r in range(rows)]

def scale(im, f):
    return im.resize((max(1, round(im.width / f)), max(1, round(im.height / f))), Image.NEAREST)

def fit(im, w=None, h=None):  # 裁掉透明邊，縮到指定寬或高
    im = im.crop(im.getbbox())
    f = im.width / w if w else im.height / h
    return scale(im, f)

CW, CH, FOOT = 32, 44, 42  # 村民每格大小、腳底位置
def villager(name):
    grid = cells(key(Image.open(os.path.join(RAW, name + '.png'))), 3, 4)
    f = grid[0][1].crop(grid[0][1].getbbox()).height / 38  # 正面站立高 38 像素
    sheet = Image.new('RGBA', (CW * 3, CH * 4))
    for r, row in enumerate(grid):
        small = [scale(c, f) for c in row]
        low = max(c.getbbox()[3] for c in small)  # 同一列共用腳底線，保留走路起伏
        for c, im in enumerate(small):
            sheet.alpha_composite(im, (c * CW + CW // 2 - im.width // 2, r * CH + FOOT - low))
    px = []
    for r, g, b, a in sheet.getdata():
        if a < 128: px.append((0, 0, 0, 0)); continue
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); h *= 360
        if l > .12 and s > .35 and 170 <= h <= 205: n = round(l * 255); px.append((n, n, n, 254))
        elif l > .12 and s > .3 and 80 <= h <= 160: n = round(l * 255); px.append((n, n, n, 253))
        else: px.append((r, g, b, 255))
    sheet.putdata(px)
    sheet.save(os.path.join(OUT, name + '.png'), optimize=True)

BUILD = {'guild': 5, 'inn': 5, 'house': 3, 'food': 3, 'shop': 3, 'armor': 3, 'smith': 3, 'pot': 2, 'church': 3}
DECOR = [['flower', 26], ['bush', 28], ['planter', 30], ['tree', 46], ['fence', 32], ['sign', 24], ['rock', 24], ['fire', 28], ['pine', 40], ['boulder', 44], ['mine', 88], ['well', 34]]
ICONS = ['gold', 'wood', 'hide', 'fame', 'ore', 'herb', 'scroll', 'bed']

def blobs(im, n):  # 依空白直欄切開，取最寬的 n 塊（魔王的尾巴跨進隔壁格時也不會被切斷）
    a = im.getchannel('A'); w, h = im.size
    filled = [a.crop((x, 0, x + 1, h)).getbbox() is not None for x in range(w)]
    runs, x = [], 0
    while x < w:
        if filled[x]:
            y = x
            while y < w and filled[y]: y += 1
            runs.append((x, y)); x = y
        else: x += 1
    runs = sorted(sorted(runs, key=lambda r: r[0] - r[1])[:n])
    return [im.crop((x0, 0, x1, h)) for x0, x1 in runs]

def small(im, name, n=256):  # 減少顏色數，檔案小很多（村民圖要保留透明度記號，不走這裡）
    im.quantize(n, Image.Quantize.FASTOCTREE).save(os.path.join(OUT, name + '.png'), optimize=True)

ITEMS = ['relic', 'ice', 'fire', 'pearl', 'feather', 'demon', 'poison', 'stone', 'awaken', 'frag']
def phase3():
    raw = lambda n: os.path.join(RAW, n + '.png')
    if os.path.exists(raw('world')):
        im = key(Image.open(raw('world'))); small(scale(im.crop(im.getbbox()), 3), 'world')
    for i in range(10):
        if os.path.exists(raw(f'r-{i}')): small(Image.open(raw(f'r-{i}')).convert('RGBA').resize((384, 256), Image.NEAREST), f'r-{i}', 96)
        if os.path.exists(raw(f'm-{i}')):
            for j, c in enumerate(blobs(key(Image.open(raw(f'm-{i}'))), 3)): small(fit(c, h=64 if j == 2 else 30), f'm-{i}-{j}')
    for name, im in zip(ITEMS, sum(cells(key(Image.open(raw('items'))), 5, 2), [])): small(fit(im, h=30), 'i-' + name)
    for r, k in enumerate('wac'):
        for j, im in enumerate(cells(key(Image.open(raw('gear'))), 5, 3)[r]): small(fit(im, h=30), f'i-{k}{j + 1}')

DECOR2 = [['fountain', 60], ['statue', 24], ['icesc', 28], ['brazier', 24], ['windmill', 60], ['obelisk', 26]]
def phase6():  # 高級裝飾、料理圖示
    raw = lambda n: os.path.join(RAW, n + '.png')
    if os.path.exists(raw('decor2')):
        for (name, w), im in zip(DECOR2, sum(cells(key(Image.open(raw('decor2'))), 3, 2), [])): small(fit(im, w), f'd-{name}')
    if os.path.exists(raw('dishes')):
        for i, im in enumerate(sum(cells(key(Image.open(raw('dishes'))), 5, 2), [])): small(fit(im, h=30), f'i-dish{i}')

def icon():  # 加入主畫面的圖示：裁成正方形，縮到 180×180
    if not os.path.exists(os.path.join(RAW, 'icon.png')): return
    im = Image.open(os.path.join(RAW, 'icon.png')).convert('RGB'); n = min(im.size)
    im.crop(((im.width - n) // 2, (im.height - n) // 2, (im.width + n) // 2, (im.height + n) // 2)).resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'icon.png'), optimize=True)

if __name__ == '__main__' and sys.argv[1:] == ['phase6']: phase6(); sys.exit()
if __name__ == '__main__' and sys.argv[1:] == ['icon']: icon(); sys.exit()
if __name__ == '__main__':
    for k, w in BUILD.items():
        small(fit(key(Image.open(os.path.join(RAW, f'b-{k}.png'))), w * 32), f'b-{k}')
    t = cells(Image.open(os.path.join(RAW, 'tiles.png')).convert('RGB'), 4, 3, 10)
    sheet = Image.new('RGB', (128, 96))
    for r, row in enumerate(t):
        for c, im in enumerate(row): sheet.paste(im.resize((32, 32), Image.NEAREST), (c * 32, r * 32))
    sheet.save(os.path.join(OUT, 'tiles.png'))
    for (name, w), im in zip(DECOR, sum(cells(key(Image.open(os.path.join(RAW, 'decor.png'))), 4, 3), [])):
        fit(im, w).save(os.path.join(OUT, f'd-{name}.png'))
    for name, im in zip(ICONS, sum(cells(key(Image.open(os.path.join(RAW, 'icons.png'))), 4, 2), [])):
        im = im.crop(im.getbbox()); fit(im, 32 if im.width >= im.height else None, None if im.width >= im.height else 32).save(os.path.join(OUT, f'i-{name}.png'))
    phase3(); phase6()
    for f in sorted(os.listdir(RAW)):
        if f.startswith('v-'): villager(f[:-4])
    print(sorted(os.listdir(OUT)))
