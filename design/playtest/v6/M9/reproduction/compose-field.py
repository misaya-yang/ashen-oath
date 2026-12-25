"""Compose labelled sheets from captured frames only; never re-render, stylize or invent pixels."""
from pathlib import Path
import json, hashlib
from PIL import Image, ImageDraw, ImageFont
P=Path(__file__).resolve().parents[1]
fontPath='/System/Library/Fonts/Supplemental/Arial.ttf'
def font(n):
 try:return ImageFont.truetype(fontPath,n)
 except OSError:return ImageFont.load_default()
bg='#151c21';fg='#edf4f2';sub='#aac2bd';blue='#8fd5d1';pad=14
def label(d,t,xy,n=15,color=fg):d.text(xy,t,fill=color,font=font(n))
def photo(canvas,fp,xy,wh):
 im=Image.open(fp).convert('RGB').resize(wh,Image.Resampling.LANCZOS);canvas.paste(im,xy)
def load(k):return json.loads((P/k/'run.json').read_text())
def write(img,f):img.save(P/f,quality=85,subsampling=0,optimize=True)
bosses={v:{r['name']:r for r in load('boss-'+v)['rows']} for v in ('before','after')}
groups={'story':['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless'],'marshals':['marshal','marshal1','marshal2','marshal3','marshal4','marshal5']}
paired=[]
for group,ids in groups.items():
 cw,ch=320,180;rh=221
 sheet=Image.new('RGB',(4*(cw+pad)+pad,86+rh*len(ids)+10),bg);d=ImageDraw.Draw(sheet)
 label(d,'ASHEN OATH  /  PHASE 1 & 2    '+group.upper(),(pad,9),27);label(d,'Raw viewport, fit to page. Attacks are live, not posed. A starred pair used different moves. See raw frames and the release journal.',(pad,46),15,sub)
 for j,(step,v) in enumerate([(1,'before'),(1,'after'),(2,'before'),(2,'after')]):label(d,f'PHASE {step}   /   '+('M8' if v=='before' else 'M9'),(pad+j*(cw+pad),67),15,blue)
 for i,k in enumerate(ids):
  for j,(step,v) in enumerate([(1,'before'),(1,'after'),(2,'before'),(2,'after')]):
   tag='p'+str(step)+'-release';cur=bosses[v][k]['images'][tag];other=bosses['before' if v=='after' else 'after'][k]['images'][tag];same=cur['actor'][10]==other['actor'][10];x=pad+j*(cw+pad);y=88+i*rh
   photo(sheet,P/('boss-'+v)/cur['file'],(x,y),(cw,ch));label(d,(k if v=='before' else 'M9')+' | '+str(cur['actor'][10])+(' *' if not same else ''),(x,y+ch+2),14);label(d,str(cur['when'])+'s, '+str(cur['actor'][11]),(x,y+ch+21),12,sub)
   if v=='after':paired.append({'boss':k,'phase':step,'beforeMove':other['actor'][10],'afterMove':cur['actor'][10],'matchedId':same,'beforeTime':other['when'],'afterTime':cur['when']})
 write(sheet,'boss-'+group+'-comparison.jpg')
(P/'boss-comparison.json').write_text(json.dumps({'matchedMoveIds':sum(q['matchedId'] for q in paired),'total':len(paired),'data':paired},indent=1)+'\n')
# One-to-one raw pixels around a real contact point, with the before and after matched to the same boss move.
detail=Image.new('RGB',(2*(500+pad)+pad,84+2*291),bg);dd=ImageDraw.Draw(detail)
label(dd,'RELEASE MATERIALS / NATIVE PIXELS',(pad,8),26);label(dd,'No sharpening or animation compositing. Camera worldView converts the original impact coordinates back to raw screenshot pixels.',(pad,44),14,sub)
for i,(k,nick) in enumerate([('rootwarden','Living root / active ground fracture'),('frostking','Cold edge / weapon contact')]):
 for j,v in enumerate(['before','after']):
  imd=bosses[v][k]['images'];f=imd.get('p1-mid',imd['p1-release']);c=f.get('camera')
  if not c:continue
  a=f['actor']; cen=([f['activeZones'][0][2],f['activeZones'][0][3]-34] if k=='rootwarden' and f['activeZones'] else [a[2]-48,a[3]-60])
  cx=(cen[0]-c['left'])*c['zoom']*c['bounds'][2]/1280+c['bounds'][0];cy=(cen[1]-c['top'])*c['zoom']*c['bounds'][3]/720+c['bounds'][1]
  src=Image.open(P/('boss-'+v)/f['file']);x=max(0,min(src.width-500,round(cx)-250));y=max(0,min(src.height-242,round(cy)-121));left=pad+j*(500+pad);top=78+i*291;detail.paste(src.crop((x,y,x+500,y+242)),(left,top));label(dd,('M8' if v=='before' else 'M9')+'  /  '+nick,(left,top+245),15);label(dd,str(a[10])+'  /  '+str(f['when'])+' sec',(left,top+266),13,sub)
write(detail,'boss-details.jpg')
# Wound -> clear -> native door -> cold reload. Numeric labels read from the recorded local slot / runtime.
cols=4;cw=310;ch=174;h=76;sheet=Image.new('RGB',((cw+pad)*cols+pad,470),bg);d=ImageDraw.Draw(sheet);label(d,'ENDLESS  /  REAL DAMAGE AT THE GATE',(pad,10),26);label(d,'Native inputs only. HUD may briefly show transient text; HP below is the actual same-frame battle value.',(pad,47),15,sub)
for i,v in enumerate(['before','after']):
 rr=load('endless-'+v)
 for j,(name,txt) in enumerate([('02-hurt','Hit'),('03-cleared-before-door','Cleared'),('04-next-wave','Next wave'),('05-real-reload','Reloaded')]):
  ph=next(z for z in rr['images'] if z['file']==name+'.jpg');x=pad+(cw+pad)*j;y=h+i*199
  photo(sheet,P/('endless-'+v)/ph['file'],(x,y),(cw,ch));label(d,f"{'M8' if v=='before' else 'M9'}  {txt}   HP {ph['hp']}/{ph['max']}",(x,y+ch+1),15)
write(sheet,'survival-comparison.jpg')
# None if captures are still producing fresh runs.
if all((P/('company-'+v)/'run.json').exists() for v in ['before','after']):
 sheet=Image.new('RGB',((cw+pad)*cols+pad,466),bg);d=ImageDraw.Draw(sheet);label(d,'ENDLESS COMPANY  /  LIVE BROWSER FIELD TEST',(pad,8),26);label(d,'Same earned town and controls; foes take free actions. W3 is a real elite encounter.',(pad,45),15,sub)
 for i,v in enumerate(['before','after']):
  for j,(fname,txt) in enumerate([('wave-1-cut-right','W1  /  cut right'),('wave-1-reverse','W1  /  change direction'),('wave-2-fight','W2  /  attack'),('wave-3-elite','W3  /  elite')]):
   x=pad+(cw+pad)*j;y=68+i*199;photo(sheet,P/('company-'+v)/(fname+'.jpg'),(x,y),(cw,ch));label(d,('M8' if v=='before' else 'M9')+'   '+txt,(x,y+ch+2))
 write(sheet,'company-comparison.jpg')
