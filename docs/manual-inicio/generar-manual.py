"""Genera las versiones Word y HTML autocontenido a partir del manual revisable."""
from pathlib import Path
import base64
import html
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

root = Path(__file__).resolve().parent
source = (root / 'manual-usuario-inicio.md').read_text(encoding='utf-8')
doc = Document()
section = doc.sections[0]
section.top_margin = section.bottom_margin = Inches(.65)
section.left_margin = section.right_margin = Inches(.7)
normal = doc.styles['Normal']
normal.font.name = 'Calibri'
normal.font.size = Pt(11)
for name in ['Title', 'Heading 1', 'Heading 2']:
    doc.styles[name].font.color.rgb = RGBColor.from_string('8B0000')
footer = section.footer.paragraphs[0]
footer.text = 'Meritocracia · Manual de usuario de Inicio | '
field = OxmlElement('w:fldSimple'); field.set(qn('w:instr'), 'PAGE'); footer._p.append(field)
parts = []

def inline(s):
    return re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', html.escape(s))

def paragraph(s, style=None):
    p=doc.add_paragraph(style=style)
    for n,chunk in enumerate(re.split(r'\*\*(.+?)\*\*',s)):
        p.add_run(chunk.replace('`','')).bold=bool(n%2)
    return p

lines=source.splitlines(); i=0; image_count=0
while i<len(lines):
    line=lines[i].strip(); i+=1
    if not line: continue
    if line.startswith('|'):
        rows=[line]
        while i<len(lines) and lines[i].startswith('|'):
            rows.append(lines[i]); i+=1
        rows=[r for r in rows if not re.match(r'^\|[\s:|\-]+$',r)]
        cells=[[c.strip() for c in r.strip('|').split('|')] for r in rows]
        table=doc.add_table(rows=1,cols=len(cells[0])); table.style='Light Shading Accent 1'
        for j,cell in enumerate(cells[0]): table.rows[0].cells[j].text=cell
        for row in cells[1:]:
            for c,t in zip(table.add_row().cells,row): c.text=t
        parts.append('<table>'+''.join('<tr>'+''.join(f'<{"th" if n==0 else "td"}>{inline(c)}</{"th" if n==0 else "td"}>' for c in row)+'</tr>' for n,row in enumerate(cells))+'</table>')
    elif line.startswith('!['):
        m=re.fullmatch(r'!\[(.*?)\]\((.*?)\)',line); caption, rel=m.groups()
        data=(root/rel).read_bytes(); image_count+=1
        p=doc.add_paragraph(); p.paragraph_format.keep_with_next=True
        p.add_run().add_picture(str(root/rel),width=Inches(6.6))
        doc.add_paragraph(caption,style='Caption')
        parts.append(f'<figure><img alt="{html.escape(caption)}" src="data:image/png;base64,{base64.b64encode(data).decode()}"><figcaption>{html.escape(caption)}</figcaption></figure>')
    elif line.startswith('#'):
        m=re.match(r'(#+) (.*)',line); depth=len(m[1]); title=m[2]
        doc.add_heading(title,0 if depth==1 else depth-1)
        parts.append(f'<h{depth}>{inline(title)}</h{depth}>')
    elif re.match(r'^\d+\. ',line):
        content=re.sub(r'^\d+\. ','',line)
        # Preserve the explicit step number, restarting each procedure at 1.
        paragraph(line)
        parts.append(f'<p class="step">{inline(line)}</p>')
    else:
        paragraph(line)
        parts.append(f'<p>{inline(line)}</p>')

doc.core_properties.title='Manual de usuario — Módulo Inicio'
doc.core_properties.subject='Meritocracia: consulta, publicación y reemplazo de documentos'
doc.core_properties.author='Poder Judicial del Perú'
doc.save(root/'Manual-usuario-Inicio.docx')
css='''body{font:16px/1.6 Segoe UI,Arial,sans-serif;color:#243346;max-width:1080px;margin:auto;padding:36px}h1,h2,h3{color:#8b0000;line-height:1.25}h2{border-bottom:1px solid #ddd;padding-bottom:10px;margin-top:40px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #ddd;text-align:left;padding:9px}th{background:#f7efeb}figure{margin:24px 0;break-inside:avoid}img{width:100%;height:auto;border:1px solid #ddd}figcaption{font-size:13px;color:#586677}.step{margin:8px 0}@media print{body{padding:0;font-size:11pt}h2,h3{break-after:avoid}img{max-height:20cm;object-fit:contain}table{font-size:9pt}a{color:inherit}}'''
(root/'Manual-usuario-Inicio.html').write_text('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Manual de usuario — Inicio</title><style>'+css+'</style><body>'+''.join(parts)+'</body></html>',encoding='utf-8')
print(f'Generados Word y HTML con {image_count} figuras.')
