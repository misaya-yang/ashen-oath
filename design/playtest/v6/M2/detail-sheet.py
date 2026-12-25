"""Before/after unaltered 1:1 subject fragments, at the corresponding actor's feet in the respective camera. Head/weapon labels are in margins; originals linked in README."""
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent
targets=[('vault','crowd','player','Guardian, before first melee'),('vault','airborne','player','Counterturn, left / lifted feet'),('vault','impact','vault-1/mob0','Break 30, the victim and blade'),('vault','multiple','vault-1/mob0','Launch 37 + shield / tap 6'),('marshal','tell-mid','chief/chief','Night marshal / rim and silhouette'),('guard','riposte','vestry/mob0','Actual ward and riposte, hit 69')]
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',14)
sheet=Image.new('RGB',(732,6*296+44),'#151b24');d=ImageDraw.Draw(sheet)
d.text((10,8),'1:1 source pixels    /    M1 left       M2 right    /    centred on encounter geometry',font=font,fill='#e3d2af')
for i,(sc,tag,who,mark) in enumerate(targets):
 top=39+i*296;d.text((8,top),mark,font=font,fill='#e3d2af')
 for j,pre in enumerate(['before','after']):
  f=R/f'{pre}-{sc}-{tag}.png';log=json.loads((R/f'{pre}-{sc}-events.json').read_text())
  e=next(a for a in log['captures'] if a['file']==f.name); actor=next((a for a in e['frames'] if a['uid']==who),None);phys=e['player'] if who=='player' else next((a for a in e['actors'] if a['id']==who),None)
  # Killed victim may no longer occur in live actors; pose geometry intentionally prevails.
  geo=actor['geometry'] if actor else {};wx=geo.get('footX',(phys or {}).get('x',0));wy=geo.get('footY',(phys or {}).get('y',0));b=e['canvas'];c=e['cam'];sx=b['x']+(wx-c['left'])/c['width']*b['w'];sy=b['y']+(wy-c['top'])/c['height']*b['h']
  img=Image.open(f).convert('RGB');x=max(0,min(img.width-350,round(sx-175)));y=max(0,min(img.height-268,round(sy-239)));sheet.paste(img.crop((x,y,x+350,y+268)),(8+j*365,top+19))
sheet.save(R/'05-actor-detail.jpg',quality=94,optimize=True)
