"""A labelled contact sheet of native PNGs; never draws a replacement gameplay frame."""
from pathlib import Path
import json,sys
from PIL import Image,ImageDraw,ImageFont,ImageOps
D=Path(__file__).resolve().parent
rel=Path(sys.argv[1])
run=json.loads((rel/'run.json').read_text())
# Preserve "missing" panels rather than silently dropping a failed phase or giving the wrong sample.
seq=[('boss','baseline','first-combo'),('boss','candidate','first-combo'),('boss','baseline','phase'),('boss','candidate','phase'),('rout','candidate','live-intact'),('rout','candidate','broken'),('rout','candidate','cold-resume'),('rout','candidate','paid-enemy-still-in-room'),('shield','baseline','live-shell'),('shield','candidate','live-shell'),('shield','candidate','stamina-empty'),('shield','candidate','recovery')]
orig=D/'release-dce731a3fb18';sources=[(orig,json.loads((orig/'run.json').read_text())),(rel,run)] if rel.resolve()!=orig.resolve() else [(rel,run)]
data={(x['case'],x['variant']):(folder,json.loads((folder/x['file']).read_text())) for folder,doc in sources for x in doc['runs']}
w,h=450,254
final=Image.new('RGB',(2*(w+16)+16,6*(h+49)+16),'#131b22');p=ImageDraw.Draw(final)
fp='/System/Library/Fonts/Supplemental/Arial.ttf';font=ImageFont.truetype(fp,17) if Path(fp).exists() else ImageFont.load_default()
for i,(test,tag,name) in enumerate(seq):
 folder,rec=data[(test,tag)];x=16+(i%2)*(w+16);y=16+(i//2)*(h+49);file=test+'-'+tag+'-'+name+'.png';meta=next((z for z in rec['images'] if z['file']==file),None)
 cap=test+' / '+('M4' if tag=='baseline' else 'M5')+' : '+name
 if meta:
  img=Image.open(folder/file);img.thumbnail((w,h),Image.Resampling.LANCZOS);final.paste(img,(x+(w-img.width)//2,y));m=meta['meta'];
  if m.get('world') is not None: cap+=f"   t={m['world']:.2f}s"
 else:p.rectangle((x,y,x+w-1,y+h-1),fill='#1b242f');p.text((x+12,y+108),'Not observed in this replay',fill='#cc9c8b',font=font)
 p.text((x+2,y+h+7),cap,fill='#ede6d5',font=font)
final.save(D/'battle-contact.jpg',quality=90,optimize=True)
