"""One private job per process. PDF data is parsed as text/images only."""
import io,json,os,re,shutil,sqlite3,subprocess,sys,unicodedata
from pathlib import Path
os.environ.update(OPENBLAS_NUM_THREADS="1",MKL_NUM_THREADS="1",OMP_THREAD_LIMIT="1")
import numpy as np
import pypdfium2 as pdf

DB,job=sys.argv[1],int(sys.argv[2])
db=sqlite3.connect(DB,timeout=6)
db.execute('PRAGMA foreign_keys=ON')
db.execute('PRAGMA secure_delete=ON')

def clean(s):
    s=unicodedata.normalize('NFKC',s).replace('\u00ad','').replace('\u200b','')
    s=re.sub(r'[\x00-\x09\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]',' ',s)
    return '\n'.join(' '.join(t.split()) for t in s.splitlines() if t.strip())

def ocr(page):
    exe=os.environ.get('CAMPUS_TESSERACT') or shutil.which('tesseract')
    if not exe:raise ValueError('OCR needed. Install Tesseract English or set CAMPUS_TESSERACT.')
    w,h=page.get_size()
    if not (w>0 and h>0):raise ValueError('Invalid page dimensions.')
    bitmap=page.render(scale=min(3.0,2450/max(w,h)))
    image=bitmap.to_pil().convert('L')
    try:
        if image.getextrema()[0]>240:return ''
        out=io.BytesIO()
        image.save(out,'PNG')
        result=subprocess.run([exe,'stdin','stdout','-l','eng','--psm','6'],input=out.getvalue(),
            capture_output=True,timeout=40,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        if result.returncode:raise ValueError('Tesseract OCR failed. Check the English language pack.')
        return clean(result.stdout.decode('utf8','replace'))
    finally:
        image.close()
        bitmap.close()

def chunks(text):
    # Windows never cross a physical PDF page. A small overlap keeps exceptions with rules.
    words=text.split()
    for start in range(0,len(words),86):
        yield ' '.join(words[start:start+120])
        if start+120>=len(words):break

def embed(records):
    # Local latent semantic analysis. Each edition learns its own term projection.
    # Store float32 query projection and unit-normalized passage embeddings.
    from collections import Counter
    bags=[Counter(re.findall(r'[^\W_]+',text.lower())) for _,_,text in records]
    df=Counter(w for bag in bags for w in bag)
    vocab=[w for w,n in df.most_common(4096) if n<=max(2,len(records)*.90)]
    if not vocab:vocab=list(df)[:512]
    if not vocab:raise ValueError('No usable terms were extracted.')
    lookup={w:i for i,w in enumerate(vocab)}
    X=np.zeros((len(records),len(vocab)),dtype='f')
    for i,bag in enumerate(bags):
        for w,n in bag.items():
            if w in lookup:X[i,lookup[w]]=1+np.log(n)
    idf=1+np.log((1+len(bags))/(1+np.array([df[w] for w in vocab],dtype='f')))
    X*=idf
    X/=np.maximum(np.linalg.norm(X,axis=1,keepdims=True),1e-8)
    k=min(96,*X.shape)
    Q=X@np.random.default_rng(23).standard_normal((X.shape[1],k),dtype='f')
    Q=np.linalg.qr(Q)[0]
    Q=np.linalg.qr(X@(X.T@Q))[0]
    _,_,V=np.linalg.svd(Q.T@X,full_matrices=False)
    Z=X@V.T
    Z/=np.maximum(np.linalg.norm(Z,axis=1,keepdims=True),1e-8)
    return json.dumps(vocab,ensure_ascii=False), (V.T*idf[:,None]).astype('<f4').tobytes(), Z.astype('<f4')

def run():
    row=db.execute("SELECT pdf FROM editions WHERE id=? AND status='Processing'",(job,)).fetchone()
    if not row:return
    try:doc=pdf.PdfDocument(row[0])
    except Exception:raise ValueError('Cannot read PDF. Check for password protection or corruption.')
    count=len(doc)
    if count<1 or count>400:raise ValueError('Choose a PDF with 1–400 pages.')
    title=clean(doc.get_metadata_dict().get('Title',''))[:300]
    db.execute('UPDATE editions SET total=?,title=? WHERE id=?',(count,title,job))
    db.commit()
    pages,records=[],[]
    tag=''
    num_ocr,empty,total=0,0,0
    for i in range(count):
        page=doc[i]
        try:
            tp=page.get_textpage()
            text=clean(tp.get_text_bounded())
            tp.close()
            method='Text'
            if len(re.findall(r'\w',text))<60 or text.count('\ufffd')>len(text)*.05:
                # Ignore printed folios without images, OCR scanned pages even with a text footer.
                if not text or any(True for _ in page.get_objects(filter=[pdf.raw.FPDF_PAGEOBJ_IMAGE])) or '\ufffd' in text:
                    recognized=ocr(page)
                    if len(recognized)>len(text) or '\ufffd' in text:
                        text=recognized
                        method='OCR'
                        num_ocr+=1
        finally:page.close()
        if not re.search(r'\w{3}',text) and len(text)<10:text=''
        if not text:empty+=1;method='Blank'
        total+=len(text)
        if len(text)>120000 or total>2500000:raise ValueError('Text volume exceeds the extraction limit. Split this PDF.')
        heading=' '.join(text.split())[:420]
        hit=re.search(r'(?:ACADEMIC REGULATIONS\s*\(?|AUTONOMOUS\]\s*|B\.?TECH\.?\s+)R[- ]?(\d\d)\b(?!\s*/)',heading,re.I)
        if hit:tag='R'+hit[1]
        pages.append((job,i+1,method,tag,text))
        if text:records.extend((i+1,j,c) for j,c in enumerate(chunks(text)))
        if len(records)>6000:raise ValueError('Too many passages. Split this PDF.')
        if i%8==0 or method=='OCR':
            if not db.execute('UPDATE editions SET progress=?,ocr=? WHERE id=?',(i+1,num_ocr,job)).rowcount:return
            db.commit()
    doc.close()
    if not records:raise ValueError('No readable text found, including after OCR.')
    vocabulary,projection,vectors=embed(records)
    db.execute('BEGIN IMMEDIATE')
    result=db.execute("SELECT document FROM editions WHERE id=? AND status='Processing'",(job,)).fetchone()
    if not result:return
    key=result[0]
    db.executemany('INSERT INTO pages VALUES(?,?,?,?,?)',pages)
    db.executemany('INSERT INTO chunks VALUES(?,?,?,?,?)',((job,*r,v.tobytes()) for r,v in zip(records,vectors)))
    db.execute("""UPDATE editions SET status='Ready',progress=?,ocr=?,empty=?,vocabulary=?,projection=?,model='LSA-TFIDF-v1' WHERE id=?""",
        (count,num_ocr,empty,vocabulary,projection,job))
    # New file bytes need an admin review before sharing with other accounts.
    db.execute("""UPDATE documents SET active=?,version=version+1,
        audience=CASE WHEN active IS NOT NULL AND
        (SELECT digest FROM editions WHERE id=active)<>(SELECT digest FROM editions WHERE id=?)
        THEN 'Admin' ELSE audience END WHERE id=?""",(job,job,key))
    db.execute('DELETE FROM editions WHERE document=? AND id<>?',(key,job))
    db.execute('UPDATE settings SET generation=generation+1')
    db.commit()

try:run()
except Exception as exc:
    db.rollback()
    reason=str(exc)[:280] if isinstance(exc,ValueError) else 'Processing failed ('+type(exc).__name__+'). Check the file and local PDF/OCR dependencies.'
    db.execute("UPDATE editions SET status='Error',error=? WHERE id=?",(reason,job))
    db.commit()
finally:db.close()
