from pathlib import Path
import html
import re
import subprocess

root = Path(__file__).resolve().parents[1]
source = Path('/Users/ulianatsvirko/Downloads/Порядок выступлений Create Smart Art 2026 для печати.pdf')
out = root / 'output/pdf/create-smart-art-2026-program-sens.html'
raw = subprocess.check_output(['pdftotext', '-layout', str(source), '-'], text=True)
pages = []
for page in raw.split('\f'):
    if not page.strip(): continue
    rows = []
    for line in page.splitlines():
        s = line.strip()
        if re.match(r'^\d+\s+', s):
            m = re.match(r'^(\d+)\s{2,}(.+?)\s{2,}(.+)$', s)
            if not m: raise ValueError(s)
            rows.append(f'<div class="row"><span class="num">{int(m[1]):02d}</span><span>{html.escape(m[2])}</span><strong>{html.escape(m[3])}</strong></div>')
        elif 'лет ·' in s or 'возрастная категория ·' in s:
            rows.append(f'<h2>{html.escape(s)}</h2>')
    pages.append(''.join(rows))
assert len(pages) == 2
blocks = []
for i, rows in enumerate(pages, 1):
    note = ''
    blocks.append(f'''<section class="page"><header><div class="eyebrow"><i></i> СЭНС / ПРОГРАММА ФЕСТИВАЛЯ</div><h1>ПОРЯДОК ВЫСТУПЛЕНИЙ</h1><p>Фестиваль юных постановщиков Create Smart Art 2026</p><div class="pageno">{i:02d}</div></header><main><div class="columns"><span>№</span><span>УЧАСТНИКИ</span><span>НАЗВАНИЕ НОМЕРА</span></div>{rows}{note}</main><footer><span>CREATE SMART ART 2026</span><span>СЭНС / {i:02d}</span></footer></section>''')
css = '''@font-face{font-family:Beni;src:url('../../assets/fonts/beni-black.otf')}@font-face{font-family:Kinetika;src:url('../../assets/fonts/kinetika-regular.otf');font-weight:400}@font-face{font-family:Kinetika;src:url('../../assets/fonts/kinetika-bold.otf');font-weight:700}@font-face{font-family:Kinetika;src:url('../../assets/fonts/kinetika-heavy.otf');font-weight:800}
@page{size:letter;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:Kinetika,sans-serif;color:#050505;background:#f4f3ef;-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{width:8.5in;height:11in;position:relative;page-break-after:always;background:#f4f3ef;overflow:hidden}.page:last-child{page-break-after:auto}header{height:139pt;background:#050505;color:#f4f3ef;padding:26pt 42pt;position:relative}.eyebrow{color:#f4f3ef;font-size:8.5pt;font-weight:800;letter-spacing:.02em;display:flex;align-items:center;gap:10pt}.eyebrow i{display:block;width:22pt;height:3pt;background:#f4f3ef}h1{font:48pt/1 Beni,sans-serif;letter-spacing:.025em;margin:15pt 0 5pt;white-space:nowrap}header p{font-size:10pt;margin:0}.pageno{font:31pt Beni,sans-serif;color:#f4f3ef;position:absolute;right:42pt;bottom:13pt}main{margin:22pt 42pt 0}.columns,.row{display:grid;grid-template-columns:39pt 269pt 220pt;align-items:center}.columns{font-size:7.6pt;font-weight:800;color:#72726e;border-bottom:.8pt solid #050505;padding-bottom:10pt;margin-bottom:12pt}.row{font-size:8.8pt;min-height:21pt;border-bottom:.4pt solid #cecdc8}.row .num{font-weight:800}.row strong{font-weight:700}.row span,.row strong{white-space:nowrap}h2{font-size:9pt;line-height:12pt;font-weight:800;text-transform:uppercase;margin:12pt 0 4pt;padding-left:12pt;border-left:3pt solid #050505}aside{margin-top:20pt;background:#050505;color:#f4f3ef;padding:10pt 13pt;font-size:8.8pt;line-height:14pt}aside b{color:#050505;font-size:8.5pt}footer{position:absolute;bottom:25pt;left:42pt;right:42pt;display:flex;justify-content:space-between;border-top:.8pt solid #050505;padding-top:9pt;color:#72726e;font-size:7.4pt;font-weight:800}'''
out.write_text('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Порядок выступлений — Create Smart Art 2026</title><style>'+css+'</style><body>'+''.join(blocks)+'</body></html>')
print(out)
