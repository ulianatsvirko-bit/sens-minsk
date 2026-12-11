from pathlib import Path
import re
import subprocess
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path('/Users/ulianatsvirko/Downloads/Порядок выступлений Create Smart Art 2026 для печати.pdf')
OUTPUT = ROOT / 'output/pdf/create-smart-art-2026-program-sens.pdf'
raw = subprocess.check_output(['pdftotext', '-layout', str(SOURCE), '-'], text=True)
pages = []
for page in raw.split('\f'):
    if not page.strip():
        continue
    items = []
    for line in page.splitlines():
        s = line.strip()
        if re.match(r'^\d+\s+', s):
            m = re.match(r'^(\d+)\s{2,}(.+?)\s{2,}(.+)$', s)
            if not m:
                raise ValueError(f'Cannot parse: {s}')
            items.append(('row', int(m[1]), m[2].strip(), m[3].strip()))
        elif 'лет ·' in s or 'возрастная категория ·' in s:
            items.append(('section', s))
    pages.append(items)
assert len(pages) == 2
assert [x[1] for page in pages for x in page if x[0] == 'row'] == list(range(1,39))

fonts = Path('/System/Library/Fonts/Supplemental')
for name, file in [('Kinetika', 'Arial.ttf'), ('KinetikaBold', 'Arial Bold.ttf'), ('KinetikaHeavy', 'Arial Bold.ttf'), ('Beni', 'Arial Black.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(fonts / file)))

INK = HexColor('#050505')
PAPER = HexColor('#F4F3EF')
PINK = HexColor('#FF1493')
MUTED = HexColor('#72726E')
LINE = HexColor('#CECDC8')
W, H = 612, 792
LEFT, RIGHT = 42, 570

def fit(c, text, font, size, x, y, maxwidth, minimum=7.4):
    while pdfmetrics.stringWidth(text, font, size) > maxwidth and size > minimum:
        size -= .2
    c.setFont(font, size)
    c.drawString(x, y, text)

c = canvas.Canvas(str(OUTPUT), pagesize=(W,H), pageCompression=1)
c.setTitle('Порядок выступлений — Create Smart Art 2026 | СЭНС')
for page_no, items in enumerate(pages, 1):
    c.setFillColor(PAPER)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(INK)
    c.rect(0, H-139, W, 139, fill=1, stroke=0)
    c.setFillColor(PINK)
    c.rect(LEFT, H-29, 22, 3, fill=1, stroke=0)
    c.setFont('KinetikaHeavy', 8.5)
    c.drawString(LEFT+33, H-30, 'СЭНС  /  ПРОГРАММА ФЕСТИВАЛЯ')
    c.setFillColor(PAPER)
    c.setFont('Beni', 30)
    c.drawString(LEFT, H-78, 'ПОРЯДОК ВЫСТУПЛЕНИЙ')
    c.setFont('Kinetika', 10.1)
    c.drawString(LEFT, H-103, 'Фестиваль юных постановщиков Create Smart Art 2026')
    c.setFillColor(PINK)
    c.setFont('Beni', 31)
    c.drawRightString(RIGHT, H-117, f'{page_no:02d}')

    y = H - 169
    c.setFillColor(MUTED)
    c.setFont('KinetikaHeavy', 7.6)
    c.drawString(LEFT, y, '№')
    c.drawString(75, y, 'УЧАСТНИКИ')
    c.drawString(350, y, 'НАЗВАНИЕ НОМЕРА')
    y -= 10
    c.setStrokeColor(INK)
    c.setLineWidth(.8)
    c.line(LEFT, y, RIGHT, y)
    y -= 13
    for item in items:
        if item[0] == 'section':
            y -= 7
            c.setFillColor(PINK)
            c.rect(LEFT, y-2, 3, 12, fill=1, stroke=0)
            c.setFillColor(INK)
            c.setFont('KinetikaHeavy', 9)
            c.drawString(LEFT+12, y, item[1].upper())
            y -= 17
        else:
            _, n, name, title = item
            c.setFillColor(INK)
            c.setFont('KinetikaHeavy', 9.2)
            c.drawString(LEFT, y, f'{n:02d}')
            c.setFont('Kinetika', 8.8)
            fit(c, name, 'Kinetika', 8.8, 75, y, 260)
            fit(c, title, 'KinetikaBold', 8.8, 350, y, 220)
            c.setStrokeColor(LINE)
            c.setLineWidth(.4)
            c.line(LEFT, y-8, RIGHT, y-8)
            y -= 21
    if page_no == 2:
        y -= 12
        c.setFillColor(INK)
        c.rect(LEFT, y-27, RIGHT-LEFT, 40, fill=1, stroke=0)
        c.setFillColor(PINK)
        c.setFont('KinetikaHeavy', 8.5)
        c.drawString(LEFT+13, y-3, 'ПОСЛЕ ВЫСТУПЛЕНИЙ')
        c.setFillColor(PAPER)
        c.setFont('Kinetika', 8.8)
        c.drawString(LEFT+13, y-17, 'Перерыв 10 минут. Затем награждение и обсуждение номеров.')
    if y < 48:
        raise ValueError(f'Page {page_no} overflow: {y}')
    c.setStrokeColor(INK)
    c.setLineWidth(.8)
    c.line(LEFT, 38, RIGHT, 38)
    c.setFillColor(MUTED)
    c.setFont('KinetikaHeavy', 7.4)
    c.drawString(LEFT, 25, 'CREATE SMART ART 2026')
    c.drawRightString(RIGHT, 25, f'СЭНС  /  {page_no:02d}')
    c.showPage()
c.save()
print(OUTPUT)
