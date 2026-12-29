"""Raster artwork for the kitchen. Includes a handwritten note, paper slips and device markings."""
from pathlib import Path
import math
from PIL import Image, ImageDraw, ImageFont
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'public' / 'kitchen'
rg = np.random.default_rng(2734)
tt = Path('/usr/share/fonts/truetype')
ot = Path('/usr/share/fonts/opentype/urw-base35')
fonts = {
    'sans': tt / 'dejavu/DejaVuSans.ttf',
    'bold': tt / 'dejavu/DejaVuSans-Bold.ttf',
    'mono': tt / 'dejavu/DejaVuSansMono.ttf',
    'plain': tt / 'dejavu/DejaVuSerif.ttf',
    'italic': ot / 'URWBookman-LightItalic.otf',
    'pen': ot / 'Z003-MediumItalic.otf',
}
def face(name, s):
    return ImageFont.truetype(str(fonts[name]), s)


atlas = Image.new('RGB', (2048, 1536), (48, 48, 46))
def make(rect, bg):
    im = Image.new('RGB', rect[2:], bg)
    return im, ImageDraw.Draw(im)


def line_text(draw, pos, msg, color, size=24, family='sans', anchor='mm'):
    draw.text(pos, msg, fill=color, font=face(family, size), anchor=anchor)


def place(rect, image, paper=0):
    x, y, w, h = rect
    p = np.array(image)
    if paper:
        p = np.clip(p + rg.normal(0, paper*.58, (h, w, 1)), 0, 255).astype('uint8')
    atlas.paste(Image.fromarray(np.pad(p, ((4, 4), (4, 4), (0, 0)), mode='edge')), (x - 4, y - 4))


def range_top():
    rect = (8, 8, 1024, 768)
    sheet, d = make(rect, '#23272a')
    for cx, cy, radius in [(268, 366, 189), (738, 326, 154)]:
        for r in (radius, radius - 8):
            for k in range(4):
                d.arc((cx - r, cy - r, cx + r, cy + r), k * 90 + 3, (k+1) * 90 - 3,
                      '#858781' if r == radius else '#656762', width=2 if r == radius else 1)
        d.line((cx - 16, cy, cx + 16, cy), '#777a75', 2)
        d.line((cx, cy - 16, cx, cy + 16), '#777a75', 2)
    line_text(d, (60, 61), 'N A M I    /    6', '#888b85', 18, 'sans', 'lm')
    line_text(d, (970, 61), 'I N D U C T I O N', '#80837d', 14, 'sans', 'rm')
    for x in (190, 534):
        for k in range(11):
            cx = x + k * 30
            d.line((cx, 657, cx, 657 + (17 if k in (0, 5, 10) else 8)), '#a0a29a', width=3)
        d.ellipse((x-3, 623, x+3, 629), fill='#898e88')
        d.ellipse((x+294, 623, x+300, 629), fill='#898e88')
    d.arc((902, 648, 934, 680), -65, 245, '#afb0a9', width=3)
    d.line((918, 640, 918, 664), '#afb0a9', 3)
    # A handful of hairline scratches in frequently scrubbed zones.
    for j in range(21):
        x = int(rg.integers(650, 880))
        y = int(rg.integers(335, 500))
        r = int(rg.integers(103, 203))
        d.arc((x-r, y-r, x+r, y+r), 40, int(rg.integers(47, 83)), '#393b3e')
    place(rect, sheet)


def recipe():
    rect = (1040, 8, 480, 668)
    sheet, d = make(rect, '#ece4c8')
    ink = '#424741'
    for i in range(10):
        d.line((25, 177+i*48, 455, 177+i*48), '#bfbea8', 1)
    d.line((43, 26, 43, 640), '#caa28f', 2)
    line_text(d, (63, 49), 'A U T U M N    K I T C H E N', '#ad623d', 15, 'bold', 'lm')
    line_text(d, (58, 115), 'Pears in syrup', ink, 61, 'pen', 'lm')
    for i, row in enumerate(('8  ripe pears   /   cut in halves', '2  cups of water', '1  cup of cane sugar', '1  cinnamon stick', 'peel of half a lemon', '', 'Save the seeds for Mei.', 'Use the blue jars!', '', 'Love,   Ma')):
        line_text(d, (67 + int(rg.integers(0, 7)), 164 + i * 48 + int(rg.integers(-4, 4))), row, '#384854', 37, 'pen', 'lm')
    # A dried ring and soft creases after years on the door.
    d.arc((273, 584, 509, 806), 214, 330, '#d4c1a3', width=3)
    d.arc((275, 586, 507, 804), 248, 276, '#c9ba9a', width=2)
    d.line((0, 332, 478, 337), '#e1d8ba', 3)
    place(rect, sheet, 4)


def graphic():
    rect = (1528, 8, 512, 386)
    sheet, d = make(rect, '#dedac4')
    d.rectangle((13, 13, 498, 372), fill='#cad3bc')
    d.ellipse((287, 35, 469, 217), fill='#c9834f')
    # Orchard windbreaks following the arc of the horizon.
    for i, col in enumerate(('#98ad99', '#6c8c7a', '#405f56', '#2e473e')):
        points = []
        for x in range(14, 498):
            y = round(177 + i*20 - .00165 * (x-210)**2 + math.sin(x*.012 + i) * 23)
            points.append((x, y))
        d.polygon([*points, (497, 296), (14, 296)], col)
        for x in range(33, 494, 8 + 4*i):
            y = points[x-14][1]
            h = int(rg.integers(5, 19)) + i*2
            d.ellipse((x - h*.24, y - h, x + h*.24, y + 4), col)
    line_text(d, (35, 334), 'PEAR  ORCHARD', '#293e39', 22, 'bold', 'lm')
    line_text(d, (470, 334), 'Autumn fair', '#37483e', 23, 'italic', 'rm')
    place(rect, sheet, 5)


def devices():
    for i in range(2):
        x = 8 + 928*i
        rect = (x, 787, 920, 140)
        sheet, d = make(rect, '#252827' if i == 0 else '#384038')
        c = '#d6dacb'
        if i == 0:
            line_text(d, (50, 70), 'N A M I', '#999d92', 20, 'bold', 'lm')
            line_text(d, (285, 70), 'Steam', c, 30, 'sans')
            d.line((367, 46, 367, 94), '#606560', 2)
            line_text(d, (516, 70), '95°', c, 59, 'mono')
            line_text(d, (677, 70), '20m', c, 40, 'mono')
            line_text(d, (840, 70), 'Ⅱ', '#c5aa76', 40, 'sans')
        else:
            line_text(d, (45, 43), 'W A T E R    L O O P', c, 23, 'bold', 'lm')
            line_text(d, (45, 96), 'FILTER  04     /     RETURN  OPEN', '#a7bcb0', 18, 'mono', 'lm')
            for j in range(24):
                xx = 470 + 11*j
                d.rectangle((xx, 46, xx + 5, 95), '#cbdeb9' if j < 19 else '#626b5d')
            line_text(d, (818, 66), '82%', '#cfd9c7', 39, 'mono')
        place(rect, sheet)
    for i in range(2):
        rect = (1528, 402 + 162*i, 512, 154)
        sheet, d = make(rect, '#afb3a7' if i == 0 else '#2f3432')
        c = '#474d45' if i == 0 else '#afb4a9'
        line_text(d, (30, 40), ('S T E A M     O V E N', 'G A L L E Y    /    1 7')[i], c, 20, 'bold', 'lm')
        line_text(d, (30, 86), ('LIFT TO RELEASE', 'GREASE FILTER')[i], c, 24, 'sans', 'lm')
        line_text(d, (30, 122), ('TRAY    30  ×  46  cm', 'WASH EVERY  14  DAYS')[i], c, 16, 'mono', 'lm')
        for j in range(49):
            x = 350 + j * 2.6
            d.line((x, 33, x, 122), c, int(rg.integers(1, 4)))
        place(rect, sheet)


def pantry():
    for i, name in enumerate(('Soba', 'Tea', 'Sea salt', 'Pear', 'Rye', 'Miso', 'Seeds', 'Oil', 'Wash', 'Mint', 'Cloves', 'Anise')):
        x, y = 8 + 339 * (i % 6), 937 + (i // 6)*174
        rect = (x, y, 331, 166)
        paper = ['#e8e0c8', '#c6c5b3', '#e5dec7'][i % 3]
        tint = ['#6d794f', '#8f543e', '#414443'][i % 3]
        sheet, d = make(rect, paper)
        d.rectangle((8, 8, 322, 157), outline=tint, width=2)
        line_text(d, (165, 77), name, '#333831', 63, 'pen' if i % 3 != 1 else 'italic')
        line_text(d, (165, 126), ('SPRING  GARDEN', 'LOCAL  CO-OP', 'RIVER  MARKET')[i % 3], tint, 15, 'bold')
        place(rect, sheet, 5)
    for i, title in enumerate(('The Winter Garden', 'GRAFTING', 'Our orchard', 'BREAD', 'RIVER HERBS', 'Salt & syrup')):
        rect = (8 + 675*(i % 3), 1290 + (i//3)*114, 667, 106)
        sheet, d = make(rect, ['#af6844', '#d1b588', '#567064', '#d7ceb6', '#46473d', '#98543c'][i])
        ink = '#edd9ad' if i in (0, 2, 4, 5) else '#353937'
        d.line((28, 15, 28, 90), ink, width=3)
        d.line((35, 15, 35, 90), ink, width=1)
        line_text(d, (63, 55), title, ink, 37, 'italic' if i % 2 == 0 else 'plain', 'lm')
        line_text(d, (620, 55), 'Vol. ' + str(i + 1), ink, 21, 'mono', 'rm')
        place(rect, sheet, 4)


for draw in (range_top, recipe, graphic, devices, pantry):
    draw()
OUT.mkdir(parents=True, exist_ok=True)
atlas.save(OUT / 'marks.webp', method=6, quality=90)
