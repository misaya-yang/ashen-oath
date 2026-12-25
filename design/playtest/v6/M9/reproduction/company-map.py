"""Plot observed XY tracks, not simulated re-enactments or superimposed game art."""
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).resolve().parents[1]
font_file='/System/Library/Fonts/Supplemental/Arial.ttf'
def F(i):
 try:return ImageFont.truetype(font_file,i)
 except:return ImageFont.load_default()
colors={'ranged':'#81b8d9','melee':'#d4a46f','charger':'#cc8996','caster':'#ac9dce','shield':'#e3cb78','flier':'#90c392','hero':'#f9fcfb'}
frame=Image.new('RGB',(1180,820),'#192126');d=ImageDraw.Draw(frame)
d.text((16,11),'WHERE THE COMPANY ACTUALLY MOVED',font=F(28),fill='#eef3f0')
d.text((16,51),'Field telemetry, no invented waypoints. Idle player, right cut, reverse, then cross: first 8.4 game seconds per wave.',font=F(17),fill='#b6c7c5')
for col,v in enumerate(['before','after']):
 data=json.load(open(p/('company-'+v)/'run.json'))['samples'];d.text((21+col*580,82),('M8 / before' if col==0 else 'M9 / after'),font=F(20),fill='#a6dbce')
 for w in [1,2,3]:
  sx=61+col*580;sy=135+(w-1)*210;ww=503;hh=140
  d.rectangle((sx,sy,sx+ww,sy+hh),outline='#506269');d.text((sx,sy-24),f'Wave {w}   /   same original save + controls',font=F(14),fill='#bbceca')
  get=lambda x,y:(int(sx+(max(40,min(880,x))-40)/840*ww),int(sy+(max(320,min(575,y))-320)/255*hh));tr={}
  for tt in data:
   if tt[1]!=w or tt[2]>8.4:continue
   for a in [*tt[4],tt[3]]:
    if a[2]<=0:continue
    tr.setdefault(a[0],{'xy':[],'role':('hero' if a[0]=='player' else a[11])})['xy'].append((tt[2],get(a[3],a[4])))
  for uid,item in sorted(tr.items(),key=lambda x:x[0]=='player'):
   xy=item['xy'];role=item['role'];c=colors.get(role,'#b6afa4');
   if len(xy)>1:d.line([j for _,j in xy],fill=c,width=3 if role=='hero' else 1)
   for target in [0,2.45,4.8,6.9]:
    t,(x,y)=min(xy,key=lambda v:abs(v[0]-target))
    if abs(t-target)<.25:d.ellipse((x-2,y-2,x+2,y+2),fill=c)
  for vx in [40,250,500,750]:xx,_=get(vx,340);d.text((xx,sy+hh+3),str(vx),font=F(11),fill='#97acb0')
  for vy in [360,445,540]:xx,yy=get(40,vy);d.text((sx-32,yy-6),str(vy),font=F(11),fill='#97acb0')
for k,(role,c) in enumerate(colors.items()):
 x=30+k*159;d.line((x,771,x+28,771),fill=c,width=3 if role=='hero' else 2);d.text((x+32,762),role,font=F(15),fill=c)
d.text((17,797),'Dots: each track at fixed observation times. Axes are gameplay world coordinates, not screen pixels. Similar arcs are not by themselves a failed AI decision.',font=F(13),fill='#a7bbb9')
frame.save(p/'company-footwork.jpg',quality=88)
