from pathlib import Path
s=b'BT /F1 20 Tf 60 760 Td (Documento de ejemplo - Manual de Inicio) Tj ET'
objs=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',b'<< /Length '+str(len(s)).encode()+b' >>\nstream\n'+s+b'\nendstream']
data=b'%PDF-1.4\n'; offsets=[]
for i,o in enumerate(objs):
    offsets.append(len(data)); data+=str(i+1).encode()+b' 0 obj\n'+o+b'\nendobj\n'
x=len(data)
data+=b'xref\n0 6\n0000000000 65535 f \n'+b''.join(('%010d 00000 n \n'%o).encode() for o in offsets)+b'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+str(x).encode()+b'\n%%EOF'
Path(__file__).with_name('ejemplo.pdf').write_bytes(data)
