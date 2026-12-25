"""Contact sheets use real browser PNGs, no composited UI, labels in the gutter only."""
import json, sys, pathlib, hashlib, textwrap
from PIL import Image, ImageDraw, ImageFont
d=pathlib.Path(sys.argv[1]); reports={f['slug']:json.loads((d/(f['slug']+'.json')).read_text()) for f in json.loads((d/'run.json').read_text())['cases']}
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',16)
def sheet(name,tiles,x=2,wide=421,high=264):
 rendered=[]
 for slug,capture,tag in tiles:
  q=reports.get(slug,{})
  shot=next((v for v in q.get('images',[]) if v['name']==capture),None)
  if not shot: continue
  path=d/shot['file']; content=path.read_bytes(); assert hashlib.sha256(content).hexdigest()==shot['sha256']
  im=Image.open(path).convert('RGB'); im.thumbnail((wide,high-25));rendered.append((im,tag,shot['file']))
 if not rendered:return []
 rows=(len(rendered)+x-1)//x;page=Image.new('RGB',(x*wide,rows*high),'#16161b');p=ImageDraw.Draw(page)
 for i,(im,label,_) in enumerate(rendered):
  px=i%x*wide;py=i//x*high;page.paste(im,(px+(wide-im.width)//2,py+5));label=label.replace(' / opportunity',' / ready').replace(' / after-follow',' / linked') if x>=4 else label
  drawfont=font
  for sz in range(15,8,-1):
   if p.textlength(label,font=drawfont)<=wide-14:break
   drawfont=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',sz)
  p.text((px+6,py+high-22),label,font=drawfont,fill='#eadfc9')
 page.save(d/(name+'.jpg'),quality=91);return [v[2] for v in rendered]
roles=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];index={}
index['seven-bench']=sheet('seven-bench',[(f'{v}-{role}-follow-desktop','skill-book',f'{v} / {role}') for role in roles for v in ('before','after')],2,520,328)
index['seven-link']=sheet('seven-link',[(f'after-{role}-follow-desktop',state,f'{role} / {state}') for role in roles for state in ('opportunity','after-follow')],2,520,328)
index['portrait']=sheet('portrait',[(f'{v}-{role}-follow-phone',state,f'{v} / {role} / {state}') for role in ('guardian','priest') for v in ('before','after') for state in ('opportunity','after-follow')],4,200,450)
index['command']=sheet('command',[(f'{v}-elementalist-{arm}-desktop','first-physical-hit',f'{v} / {arm} / hit') for v in ('before','after') for arm in ('commandSlot','commandManual')]+[('after-elementalist-commandOff-desktop','settings-off','disabled in ordinary keyboard settings'),('after-elementalist-commandOff-desktop','ordinary-attack','same W,W,J = ordinary light attack')],2,435,272)
index['old-profiles']=sheet('old-profiles',[(f'{v}-{role}-savedBook-{size}',state,f'{v} / {role} / {state}') for role,size in [('swordsman','desktop'),('guardian','phone')] for v in ('before','after') for state in ('workbench-entry','school-two' if role=='swordsman' else 'both-awakenings')],2,376,310)
(d/'collages.json').write_text(json.dumps(index,indent=2)+'\n')
