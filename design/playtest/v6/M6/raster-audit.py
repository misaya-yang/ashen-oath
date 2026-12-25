"""Measure actual output, do not replace the before game by hiding a DOM element."""
import pathlib,sys,json,hashlib,math
from PIL import Image, ImageOps
d=pathlib.Path(sys.argv[1]);raw={}
def j(p): return json.loads((d/p).read_text())
for x in j('run.json')['cases']: raw[(x['variant'],x['role'],x['mode'],x['viewport'])]=j(x['slug']+'.json')
def get(r,n): return next((s for s in r.get('images',[]) if s['name']==n),None)
def crop(s,rect):
 p=d/s['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==s['sha256'];im=Image.open(p).convert('RGB');x,y,w,h=rect
 return im.crop((max(0,round(x)),max(0,round(y)),min(im.width,round(x+w)),min(im.height,round(y+h))))
def classify(im):
 if im.width<7 or im.height<7:return None
 pix=im.load();n=0;gold=0;strong=0
 for y in range(im.height):
  for x in range(im.width):
   if min(x,im.width-1-x,y,im.height-1-y) <= 4:
    r,g,b=pix[x,y];n+=1;gold+=r>=165 and g>=106 and b<g*.9 and r-b>42;strong+=r>205 and g>155 and 25<r-b
 return {'size':im.size,'rimPixels':n,'warmGoldFraction':round(gold/n,4),'brightWarmFraction':round(strong/n,4)}
pair=[];cases={r['role']:r for r in json.loads((d.parent/'combat-tapes.json').read_text())['cases']}
for role in ['priest','guardian','elementalist']:
 pairOne={'role':role,'target':cases[role]['target']}
 for v in ['before','after']:
  r=raw.get((v,role,'follow','desktop'),{});s=get(r,'matched-pre-input')
  if not s:continue
  m=s['sample'];b=next((x[1] for x in m['allSkillBounds'] if x[0]==pairOne['target']),None)
  if not b:continue
  pairOne[v]={'image':s['file'],'world':m['t'],'inputStep':m['f'],'actorXY':[m['p']['x'],m['p']['y']],'framePixels':classify(crop(s,b)),'rect':b};  
 pairOne['registered']=(bool(pairOne.get('before') and pairOne.get('after')) and pairOne['before']['inputStep']==pairOne['after']['inputStep'] and pairOne['before']['actorXY']==pairOne['after']['actorXY'])
 pair.append(pairOne)
phone=[];example=[]
for (v,role,k,size),r in raw.items():
 if v!='after' or k not in ['follow','fullMotion']:continue
 ss=get(r,'opportunity');h=get(r,'after-follow')
 if not ss or not h:continue
 m=ss['sample'];paper=h['sample'];a=next((x for x in paper['dom']['hull'] if x.get('visible')),None)
 buttons=[b for b in m['dom']['btn'] if b.get('visible')];rec={'role':role,'view':size,'mode':k,'ready':ss['file'],'world':m['t'],'visibleTargets':buttons,'footApprox':m['foot'],'confirmation':h['file'],'label':a,'expiredAt':r.get('cues',{}).get('expired',{}).get('t') if r.get('cues',{}).get('expired') else None}
 if size=='phone' and a:
  x,y,w,h0=a['box'];cuts=[]
  for name,b in paper['cluster']:
   if not isinstance(name,str) or not name:continue
   u,o,bw,bh=b;iw=max(0,min(x+w,u+bw)-max(x,u));ih=max(0,min(y+h0,o+bh)-max(y,o));area=iw*ih
   if area>0:cuts.append([name,round(area,2)])
  rec['overlapWithOtherBoxesPx2ExceptSelf']=[v for v in cuts if 'class-follow-confirm' not in v[0]];rec['overlapIncludingSelfForAudit']=cuts;rec['insidePhone']=x>=0 and y>=0 and x+w<=390+.1 and y+h0<=844+.1
  phone.append(rec)
 else:example.append(rec)
o={'rasterMethod':'Using lossless real runtime PNGs: 5px inner perimeter of actual skill-button DOM bounds, warm “gold” threshold R≥165 G≥106 B<.9G and R−B>42. Fraction is descriptive only, not perceptual or accessibility proof. The 3 frozen-clock comparisons record exact tick+actor position; CSS animation assessed separately by computed styles.','matched':pair,'phone':phone,'desktop':example}
(d/'real-raster-audit.json').write_text(json.dumps(o,indent=1,ensure_ascii=False)+'\n')
