"""Unretouched real screenshot contact sheets. Only scale/labels and labelled native-coordinate crop; never paint the gameplay."""
import json,sys,hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
folder=Path(sys.argv[1]); result=json.loads((folder/'run.json').read_text())
P=lambda a: json.loads((folder/(a+'.json')).read_text())
files=[]
for f in ['/System/Library/Fonts/PingFang.ttc','/System/Library/Fonts/STHeiti Medium.ttc','/System/Library/Fonts/Supplemental/Arial.ttf']:
 if Path(f).exists():
  FONT=f;break
def ft(n):return ImageFont.truetype(FONT,n)
def get(slug,l):
 a=P(slug);q=next((i for i in a['images'] if i['label']==l),None)
 if not q:return None,None
 b=(folder/q['file']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==q['sha']
 files.append([q['file'],q['sha']])
 return Image.open(folder/q['file']).convert('RGB'),q
def contain(canvas,im,box):
 if not im:return
 from PIL import ImageOps
 l,t,w,h=box;fit=ImageOps.contain(im,(w,h),method=Image.Resampling.LANCZOS);canvas.paste(fit,(l+(w-fit.width)//2,t+(h-fit.height)//2))
names={'hearth':'续火','vigil':'守钟','gale':'穿廊','reliquary':'镇祷','astral':'星律','breaker':'破军'}
for start in [0,3]:
 group=list(names)[start:start+3];image=Image.new('RGB',(1150,82+3*355),(16,22,29));D=ImageDraw.Draw(image)
 D.text((24,15),'四件套实战  /  '+('01' if not start else '02'),font=ft(29),fill='#f0e6d4');D.text((707,29),'未修改生产画面  ·  真实输入  ·  Air',font=ft(18),fill='#b9cacd')
 for j,s in enumerate(group):
  y=75+j*355;b,br=get('before-combat-'+s+'-desktop','matched-old-opportunity');a,ar=get('after-combat-'+s+'-desktop','active-field')
  D.text((22,y),names[s]+'  /  M6 对时',font=ft(18),fill='#e0caaa');D.text((591,y),'M7  /  实战触发',font=ft(18),fill='#ebd7a5')
  contain(image,b,(15,y+29,552,310));contain(image,a,(584,y+29,552,310))
 image.save(folder/('field-pairs-0'+('1' if not start else '2')+'.jpg'),quality=91,subsampling=0)
im=Image.new('RGB',(1150,79+3*281),(16,22,29));D=ImageDraw.Draw(im);D.text((24,14),'套装效果局部  /  实机坐标裁切',font=ft(26),fill='#f0e6d4');D.text((715,29),'放大可能放大 JPEG 采样；原图在目录中',font=ft(15),fill='#b9cacd')
regions=[]
for j,s in enumerate(names):
 a,ar=get('after-combat-'+s+'-desktop','active-field')
 if not a or not ar.get('projection'):continue
 x,y=ar['projection']['screen'];W,H=a.size;z=int(190*1.22);ht=198;l=max(0,min(W-z,round(x-z/2)));t=max(0,min(H-ht,round(y-ht*.60)));crop=a.crop((l,t,l+z,t+ht));bx=18+j%2*570;by=73+j//2*281
 D.text((bx,by),names[s]+' / '+ar['projection']['source'],fill='#e0caaa',font=ft(17));contain(im,crop,(bx,by+27,538,238))
 regions.append({'set':s,'source':ar['file'],'raw':ar['sha'],'crop':[l,t,l+z,t+ht],'at':ar['projection']})
im.save(folder/'field-details.jpg',quality=92,subsampling=0)
layout=Image.new('RGB',(1260,980),(16,22,29));D=ImageDraw.Draw(layout);D.text((22,15),'五部位装备  /  真实旧档冷读',font=ft(29),fill='#f0e6d4')
for n,(slug,label,cap,box) in enumerate([
('before-paid-bell_blade-desktop','inventory-entry','M6 / 行囊入口',(15,86,585,329)),
('after-paid-bell_blade-desktop','inventory-entry','M7 / 五槽统一工作台',(615,86,625,329)),
('after-paid-bell_blade-desktop','signed-details','告解银刃 / 专属词条',(15,475,520,355)),
('after-signet-blank_signet-desktop','signed-details','未刻之戒 / 任务结算所得',(530,475,500,355)),
('after-crafted-hinge_mail-phone','signed-details','千户甲 / 390×844',(1032,475,202,446))]):
 a,ar=get(slug,label);x,y,w,h=box;D.text((x+8,y-23),cap,fill='#e0caaa',font=ft(16));contain(layout,a,box)
layout.save(folder/'equipment-layouts.jpg',quality=91,subsampling=0)
(folder/'plate-sources.json').write_text(json.dumps({'sources':files,'crops':regions,'notes':'Original PNG/JPEG was not redrawn. Pairs use registered same physical control and world tick; any actual offset, changed pose or gameplay deviation is in each case receipt.'},ensure_ascii=False,indent=1)+'\n')
