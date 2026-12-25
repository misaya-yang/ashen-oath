"""Build sheets only from real, full-size, byte-hashed browser frame receipts; no role or image synthesis.
Usage: python sheets.py. Gray samples are derived with Rec.709 Y' from the labeled originals."""
from pathlib import Path
import hashlib, json, math
from PIL import Image, ImageDraw, ImageFont
import numpy as np

here=Path(__file__).resolve().parent
jobs={
    '01-crowd-and-actors': [('vault', k) for k in ('opening-visible','crowd','before-impact','impact','multiple','airborne')],
    '02-marshal-read': [('marshal', k) for k in ('opening-visible','tell-early','tell-mid','tell-late','overlap','other-shape')],
    '03-parryable-duo': [('guard', k) for k in ('opening-visible','tell-early','tell-mid','tell-late','second-guard','actual-parry','riposte')],
    '04-portrait-dark': [(sc,k) for sc in ('portrait','guard-portrait') for k in ('tell-early','tell-late','second-guard','overlap')],
}
def font(size):
    for p in ['/System/Library/Fonts/Supplemental/Arial.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if Path(p).exists(): return ImageFont.truetype(p,size)
    return ImageFont.load_default()
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()
def raw(sc,phase,key):
    events=here/(f'{phase}-{sc}-visible-events.json' if key=='opening-visible' else f'{phase}-{sc}-events.json')
    if not events.is_file():return None
    log=json.loads(events.read_text());entry=next((x for x in log['captures'] if x['file']==f'{phase}-{sc}-{key}.png'),None)
    if not entry: return None
    p=here/entry['file'];im=Image.open(p).convert('RGB')
    expected=(390,844) if 'portrait' in sc else (1280,720)
    if im.size!=expected:raise ValueError(f'Bad raster {p}: actual {im.size}, expected {expected}')
    return p,im,entry
def gray(im):
    arr=np.asarray(im,dtype=np.float32);return Image.fromarray(np.uint8(np.rint(np.dot(arr[...,:3],[.2126,.7152,.0722])))).convert('RGB')
def thumb(im,w,h):
    new=im.copy();new.thumbnail((w,h),Image.Resampling.LANCZOS);return new
data={'notes':'Timestamps and raw hash identify original screenshots; sheets scale the entire original, no inpainting, no replacement, no gamma changes except explicitly labeled gray checks. A missing pair is never rendered.', 'contactSheets':{}}
for label,targets in jobs.items():
    mobile='portrait' in label;rows=[]
    for scene,key in targets:
        a,b=raw(scene,'before',key),raw(scene,'after',key)
        if a and b:rows.append((scene,key,a,b))
    if not rows:continue
    cw,ch=(260,563) if mobile else (558,314);columns=3 if mobile else 2
    W=cw*columns+(columns+1)*14;H=66+(ch+58)*len(rows)+12;s=Image.new('RGB',(W,H),'#11171d');d=ImageDraw.Draw(s)
    d.text((14,9),f"M2  /  {label}      |      full frames / matched scenario",font=font(15),fill='#f2efe5')
    for i,name in enumerate(['M1 baseline','M2 candidate', 'M2 gray, muted'][:columns]):d.text((14+i*(cw+14),34),name,font=font(16),fill='#f0c87c')
    receipt=[]
    for n,(scene,key,a,b) in enumerate(rows):
        top=62+n*(ch+58)
        for i,src in enumerate([a,b,b][:columns]):
            p,im,state=src;img=thumb(gray(im) if i==2 else im,cw,ch)
            x=14+i*(cw+14);s.paste(img,(x,top))
            d.text((x,top+ch+5),f"{scene} / {key}  |  t={state['time']:.2f}s",font=font(13),fill='#e6e6e6')
            d.text((x,top+ch+23),f"alive {state['alive']} / in visible canvas {state['inAperture']}",font=font(12),fill='#9ca9b6')
            if i!=2:receipt.append({'original':p.name,'sha256':digest(p),'time':state['time'],'alive':state['alive'],'captureRationale':state['why']})
            elif key in ['tell-late','second-guard','overlap']:
                gp=here/f"gray-{scene}-{key}.png";gray(im).save(gp,optimize=True)
    file=here/f'{label}.jpg';s.save(file,quality=88,optimize=True)
    data['contactSheets'][file.name]=receipt
if not data['contactSheets']:raise SystemExit('No actual before/after PNG pair with sidecars; nothing generated.')
(here/'capture-provenance.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
