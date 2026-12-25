"""Unaltered-pixel crops from original, hashed production-browser frames; source coordinates in JSON.
Rows use one metadata-driven crop rectangle for both versions (not image alignment/correction)."""
from PIL import Image,ImageDraw
from pathlib import Path
import hashlib,json
R=Path(__file__).resolve().parent
cases=[('motion','dodge-plus-6','Dodge: residue window'),('motion','hit-plus-one','Contact: after one sampled frame'),('blade','smear-ground_4-2','Sword: fourth active cut'),('dive','jump-plus-2','Airborne: lift'),('dive','heavy-landing-plus-2','Grave plunge: landing')]
raw=[]
for mode,label,caption in cases:
    pair=[]
    for leg in ('baseline','candidate'):
        doc=json.loads((R/f'{leg}-frames-{mode}.json').read_text())
        row=next(x for x in doc['frames'] if x['label']==label);file=R/row['file'];im=Image.open(file).convert('RGB');assert hashlib.sha256(file.read_bytes()).hexdigest()==row['sha256'];assert im.size==(1280,720)
        s=row['sample'];geo=s['hitTarget']['shape'] if mode=='motion' and label.startswith('hit') else s['player']['shape']
        xy=[(geo['head']['x']+geo['foot'][0])/2,(geo['head']['y']+geo['foot'][1])/2]
        if mode=='blade' and geo.get('tip'):xy[0]=(xy[0]+geo['tip']['x'])/2
        b=s['aperture'];xp=b['x']+(xy[0]-s['left'])/s['width']*b['w'];yp=b['y']+(xy[1]-s['top'])/s['height']*b['h'];pair.append((row,im,(xp,yp)))
    x=max(0,min(1280-372,round(sum(x[2][0] for x in pair)/2-186)));y=max(0,min(720-226,round(sum(x[2][1] for x in pair)/2-113)));rc=[x,y,x+372,y+226];raw.append((caption,pair,rc))
out=Image.new('RGB',(760,34+2*254*3),(17,20,28));draw=ImageDraw.Draw(out);draw.text((10,10),'LOCAL CHROMIUM | 1:1 PIXELS | each row pair: top = M2, bottom = first M3',fill='white')
ledger=[]
for idx,(caption,pair,rc) in enumerate(raw):
    column=idx%2;block=idx//2;x=column*380;top=34+block*508
    for j,(row,im,_) in enumerate(pair):
        y=top+j*254;out.paste(im.crop(tuple(rc)),(x,y));draw.text((x+5,y+230),caption+' | '+('PRE' if j==0 else 'M3')+' | t=%.4f'%row['sample']['time'],fill='#e0e4ef')
        ledger.append({'label':caption,'leg':('PRE','M3')[j],'cropOnOriginal':rc,'source':row['file'],'sourceSHA':row['sha256'],'t':row['sample']['time']})
out.save(R/'action-details.png',optimize=True)
(R/'action-details.json').write_text(json.dumps(ledger,indent=2,ensure_ascii=False)+'\n')
