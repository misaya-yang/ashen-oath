"""Build a contact sheet only from hash-verified real local browser PNGs.
Never invent a missing frame or pad a sparse sequence with a composite.
Usage: python make-contact.py <motion|blade|dive|rootwarden|marshal...>.
PIL is the only optional tool, not a product dependency.
"""
from pathlib import Path
from hashlib import sha256
from PIL import Image, ImageDraw, ImageFont
import argparse, json, math
R=Path(__file__).resolve().parent

def sources(name):
    out=[]
    for leg in ('baseline','candidate'):
        path=R/f'{leg}-frames-{name}.json'
        if not path.is_file(): raise ValueError(f'No real {leg} browser samples: {path.name}')
        row=json.loads(path.read_text());found={}
        if row['errors'] or row['failedHttp'] or row['shader'] or row['external'] or not row['served'].get('sha256'):
            raise ValueError(f'Failed verification: {path.name}')
        for meta in row['frames']:
            img=R/meta['file']
            if not img.is_file() or sha256(img.read_bytes()).hexdigest()!=meta['sha256']:
                raise ValueError(f'Frame mismatch: {img.name}')
            if Image.open(img).size!=(1280,720):raise ValueError(f'Unexpected viewport: {img.name}')
            found[meta['label']]=(img,meta['sample'])
        out.append(found)
    return out

def render(name,select):
    rows=sources(name);first=rows[0];other=rows[1]
    if select:labels=select
    elif name=='motion':labels=['before','dodge-plus-3','dodge-plus-6','dodge-plus-9','dodge-plus-17','hit','hit-plus-one','hit-plus-two']
    elif name=='dive':labels=['before','jump-first','jump-plus-2','jump-plus-5','heavy-landing','heavy-landing-plus-2','heavy-landing-plus-5']
    elif name=='blade':labels=['smear-ground_4-0','smear-ground_4-1','smear-ground_4-2','smear-ground_4-3','smear-ground_6-2','smear-sword_heavy-2']
    else:labels=['before','onset','push','shock','quote','release','restored']
    missing=[lab for lab in labels if lab not in first or lab not in other]
    if missing:raise ValueError('Actual comparison frames missing: '+', '.join(missing))
    w,h=320,180;cols=4;rowsN=math.ceil(len(labels)/cols);b=Image.new('RGB',(cols*w,2*rowsN*(h+28)+34),'#10131b');p=ImageDraw.Draw(b)
    p.text((8,10),'V6 M3 | '+name+' | real Chromium / same 1280 x 720 game | upper block: before, lower: candidate',fill='white')
    for j,boxes in enumerate(rows):
        for i,label in enumerate(labels):
            image,state=boxes[label];tile=Image.open(image).convert('RGB').resize((w,h),Image.Resampling.LANCZOS);x=(i%cols)*w;y=34+(j*rowsN+i//cols)*(h+28)
            b.paste(tile,(x,y));p.text((x+7,y+h+6),('%s  %s  t=%.3fs'%('PRE' if j==0 else 'POST',label,state['time'])),fill='#e8eaf3')
    out=R/(name+'-contact.jpg');b.save(out,quality=90);print(out.name,len(labels),'matched original pairs')
if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__);arg.add_argument('scene');arg.add_argument('labels',nargs='*');o=arg.parse_args()
    try:render(o.scene,o.labels)
    except ValueError as e:arg.exit(2,str(e)+'\n')
