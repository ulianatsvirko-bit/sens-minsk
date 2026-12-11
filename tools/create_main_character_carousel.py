"""Export the seven-slide СЭНС / The Main Character Instagram carousel."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageOps
import shutil

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets/events/main-character-high-heels"
OUT = ROOT / "output/main-character-high-heels"
ASSETS.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
SOURCES = {
    "heels.jpg": Path('/Users/ulianatsvirko/Downloads/_ (67).jpeg'),
    "cat.jpg": Path('/Users/ulianatsvirko/Downloads/_ (66).jpeg'),
    "lace.jpg": Path('/Users/ulianatsvirko/Downloads/_ (69).jpeg'),
    "disco.jpg": Path("/Users/ulianatsvirko/Downloads/When you're out of the moment, focus on the disco ball_.jpeg"),
    "glass.jpg": Path('/Users/ulianatsvirko/Downloads/_ (50).jpeg'),
    "dance.jpg": Path('/Users/ulianatsvirko/Downloads/_ (51).jpeg'),
    "silhouettes.jpg": Path('/Users/ulianatsvirko/Downloads/_ (54).jpeg'),
    "ksenia.png": Path('/Users/ulianatsvirko/Desktop/Снимок экрана 2026-10-15 в 08.24.59.png'),
    "ksenia-new.jpg": Path('/Users/ulianatsvirko/Downloads/217E4ECA-21C8-430A-9B58-6FD2D85CF401.JPG'),
}
for name, src in SOURCES.items():
    if not (ASSETS / name).exists():
        shutil.copy2(src, ASSETS / name)

W, H = 1080, 1350
INK, PAPER, MUTED, PINK = '#050505', '#F4F3EF', '#B3B3AE', '#FF1493'
FONT_DIR = ROOT / 'assets/fonts'
def font(name, size): return ImageFont.truetype(str(FONT_DIR / name), size)
BENI = lambda n: font('beni-black.otf', n)
REG = lambda n: font('kinetika-regular.otf', n)
MED = lambda n: font('kinetika-medium.otf', n)
BOLD = lambda n: font('kinetika-bold.otf', n)
HEAVY = lambda n: font('kinetika-heavy.otf', n)

def photo(name, box, anchor=(.5,.5), brightness=1):
    x0,y0,x1,y1=box; target=(x1-x0,y1-y0)
    src=Image.open(ASSETS/name).convert('RGB')
    if name == 'ksenia.png':
        src=src.crop((88, 8, src.width-24, src.height-30))
    src=ImageOps.grayscale(src).convert('RGB')
    src=ImageOps.fit(src,target,method=Image.Resampling.LANCZOS,centering=anchor)
    src=ImageEnhance.Contrast(src).enhance(1.12)
    if brightness != 1: src=ImageEnhance.Brightness(src).enhance(brightness)
    return src

def base(n, label='HIGH HEELS / 25.10'):
    im=Image.new('RGB',(W,H),INK); d=ImageDraw.Draw(im)
    logo=Image.open(ROOT/'assets/sens-logo-lockup.png').convert('RGBA')
    logo.thumbnail((315,66),Image.Resampling.LANCZOS)
    im.paste(logo,(64,37),logo)
    d.text((W-64,68),label,font=HEAVY(18),fill=MUTED,anchor='ra')
    d.line((64,112,W-64,112),fill='#454542',width=2)
    return im,d

def lines(d, x, y, items, ft, fill=PAPER, gap=None):
    step=gap or int(ft.size*1.12)
    for item in items:
        d.text((x,y),item,font=ft,fill=fill); y+=step
    return y

slides=[]
# 01 — the monochrome legs become the one deliberate image on the poster.
im,d=base(1,'ВОСКРЕСЕНЬЕ  /  16:00')
im.paste(photo('heels.jpg',(492,130,1080,1260),anchor=(.50,.54)),(492,130)); d=ImageDraw.Draw(im)
d.rectangle((0,130,493,1260),fill=INK)
d.text((64,200),'THE MAIN',font=BENI(97),fill=PAPER)
d.text((64,302),'CHARACTER',font=BENI(81),fill=PAPER)
d.rectangle((64,419,418,425),fill=PINK)
d.text((68,480),'НАПРАВЛЕНИЕ',font=HEAVY(23),fill=MUTED)
d.text((64,529),'HIGH HEELS',font=BOLD(53),fill=PAPER)
d.text((68,728),'МАСТЕР-КЛАСС',font=HEAVY(30),fill=PINK)
lines(d,68,820,['С КСЕНИЕЙ','АГАФОНОВОЙ'],BOLD(36),PAPER,49)
d.text((68,1104),'25 ОКТЯБРЯ',font=HEAVY(31),fill=PINK)
d.text((68,1150),'ВОСКРЕСЕНЬЕ  ·  16:00',font=MED(27),fill=PAPER)
slides.append(im)

# 02 — close gaze, with the question on a quiet black field.
im,d=base(2)
im.paste(photo('cat.jpg',(0,128,1080,720),anchor=(.5,.35),brightness=.82),(0,128)); d=ImageDraw.Draw(im)
d.rectangle((0,720,1080,1259),fill=INK)
d.text((64,762),'А ЧТО, ЕСЛИ',font=BOLD(47),fill=PAPER)
lines(d,64,827,['ПЕРЕСТАТЬ ДУМАТЬ,','КАК ТЫ ВЫГЛЯДИШЬ,'],BOLD(47),PAPER,63)
d.rectangle((64,995,240,1001),fill=PINK)
lines(d,64,1040,['И НАЧАТЬ ЧУВСТВОВАТЬ,','КАК ТЫ ДВИГАЕШЬСЯ?'],BOLD(42),PAPER,57)
slides.append(im)

# 03 — editorial type over the dark coupe photograph.
im,d=base(3)
silhouettes=Image.open(ASSETS/'silhouettes.jpg').convert('RGB')
silhouettes=ImageOps.contain(silhouettes,(1080,540),method=Image.Resampling.LANCZOS)
silhouette_field=Image.new('RGB',(1080,540),PAPER)
silhouette_field.paste(silhouettes,((1080-silhouettes.width)//2,(540-silhouettes.height)//2))
im.paste(silhouette_field,(0,560)); d=ImageDraw.Draw(im)
d.rectangle((0,128,1080,560),fill=INK)
d.text((64,169),'НАУЧИМСЯ УВЕРЕННЕЕ',font=BOLD(55),fill=PAPER)
d.text((64,241),'ВЛАДЕТЬ ТЕЛОМ',font=BOLD(70),fill=PAPER)
d.rectangle((64,359,244,365),fill=PINK)
lines(d,64,402,['ДЕРЖАТЬ ОСАНКУ, УПРАВЛЯТЬ','ВЗГЛЯДОМ И ДЕЛАТЬ КАЖДЫЙ','ШАГ ВЫРАЗИТЕЛЬНЫМ.'],MED(39),PAPER,53)
d.rectangle((0,1100,1080,1260),fill=INK)
d.text((64,1146),'ТВОЁ ТЕЛО. ТВОЯ ПОДАЧА.',font=BOLD(42),fill=PAPER)
slides.append(im)

# 04 — the disco ball gives the cinematic cue.
im,d=base(4)
im.paste(photo('disco.jpg',(0,128,1080,1260),anchor=(.5,.40),brightness=.59),(0,128)); d=ImageDraw.Draw(im)
d.rectangle((0,128,1080,485),fill=INK)
lines(d,64,170,['ВЫУЧИМ ЭФФЕКТНУЮ','СВЯЗКУ HIGH HEELS'],BOLD(58),PAPER,75)
d.text((64,359),'И ДОБАВИМ В НЕЁ СВОЮ',font=MED(39),fill=PAPER)
d.text((64,411),'ПОДАЧУ И ХАРАКТЕР.',font=BOLD(42),fill=PINK)
d.rectangle((0,930,1080,1260),fill=INK)
lines(d,64,975,['ПРОЯВИМ ЖЕНСТВЕННОСТЬ','В ДВИЖЕНИИ — КАК БУДТО','СНИМАЕМСЯ В СВОЁМ КЛИПЕ.'],MED(38),PAPER,57)
slides.append(im)

# 05 — the supplied portrait is a screenshot; crop removes its UI edges.
im,d=base(5,'ВЕДУЩАЯ / HIGH HEELS')
im.paste(photo('ksenia-new.jpg',(0,128,1080,920),anchor=(.50,.40)),(0,128)); d=ImageDraw.Draw(im)
d.rectangle((0,920,1080,1260),fill=INK)
d.text((64,955),'ВЕДЁТ',font=HEAVY(28),fill=PINK)
d.text((64,1004),'КСЕНИЯ АГАФОНОВА',font=BENI(79),fill=PAPER)
lines(d,68,1128,['Проведёт от первых движений','до связки, где можно быть собой.'],MED(30),PAPER,43)
slides.append(im)

# 06 — restrained texture and a clear manifesto.
im,d=base(6)
im.paste(photo('lace.jpg',(575,128,1080,1260),anchor=(.5,.5),brightness=.50),(575,128)); d=ImageDraw.Draw(im)
d.rectangle((0,128,576,1260),fill=INK)
lines(d,64,248,['НЕ НУЖНО','ИГРАТЬ КОГО-ТО','ДРУГОГО.'],BOLD(55),PAPER,75)
d.rectangle((64,539,225,545),fill=PINK)
lines(d,64,627,['ДВА ЧАСА,','ЧТОБЫ','ПОЧУВСТВОВАТЬ','СЕБЯ СВОБОДНЕЕ'],BOLD(48),PAPER,67)
d.text((64,964),'И УВЕРЕННЕЕ',font=BOLD(45),fill=PINK)
d.text((64,1028),'В СВОЁМ ТЕЛЕ.',font=BOLD(45),fill=PINK)
slides.append(im)

# 07 — all booking information in large, readable blocks.
im,d=base(7,'ЗАПИСЬ / DIRECT')
d.text((64,166),'THE MAIN',font=BENI(94),fill=PAPER)
d.text((64,267),'CHARACTER',font=BENI(88),fill=PAPER)
d.text((64,385),'25 ОКТЯБРЯ',font=HEAVY(45),fill=PINK)
d.text((64,452),'16:00–18:00',font=BOLD(73),fill=PAPER)
d.line((64,564,1016,564),fill='#52524E',width=2)
lines(d,64,608,['КУЛЬТУРНЫЙ ХАБ «СЭНС»','УЛ. КУЛЬМАН, 1/2'],MED(37),PAPER,53)
d.line((64,748,1016,748),fill='#52524E',width=2)
lines(d,64,790,['50 РУБ. ПРИ ПРЕДОПЛАТЕ','60 РУБ. В ДЕНЬ МЕРОПРИЯТИЯ'],BOLD(36),PAPER,54)
d.line((64,925,1016,925),fill='#52524E',width=2)
lines(d,64,960,['УРОВЕНЬ: СРЕДНИЙ И ВЫШЕ','С СОБОЙ КАБЛУКИ'],MED(34),PAPER,53)
d.rectangle((64,1093,1016,1213),fill=PINK)
d.text((93,1118),'МЕСТ НЕМНОГО  ·  ЗАПИСЬ В DIRECT',font=HEAVY(32),fill=INK)
slides.append(im)

for n, im in enumerate(slides,1):
    im.save(OUT / f'main-character-{n:02d}.jpg',quality=95,subsampling=0)
thumbs=[]
for im in slides:
    t=im.copy(); t.thumbnail((270,338)); thumbs.append(t)
sheet=Image.new('RGB',(270*4,338*2),PAPER)
for i,t in enumerate(thumbs): sheet.paste(t,((i%4)*270,(i//4)*338))
sheet.save(OUT/'contact-sheet.jpg',quality=95)
print(f'Created {len(slides)} slides: {OUT}')
