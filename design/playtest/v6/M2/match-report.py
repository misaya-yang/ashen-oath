"""Compare uncropped original PNG + game and paper-tested anchors; no synthetic sprites or recoloring."""
import json,sys,hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parent
recs=[]
for prefix in sys.argv[1:] or ['rsi-before','rsi-after']:
 fn=root/f'{prefix}-vault-events.json'
 if not fn.is_file():continue
 d=json.loads(fn.read_text())
 for e in d['captures']:
  recs.append({'prefix':prefix,'log':d,'event':e})
if not recs:raise SystemExit('No matched captures')
cs=sorted(set(r['prefix'] for r in recs),reverse=True)
if 'rsi-before' in cs:cs=['rsi-before']+[x for x in cs if x!='rsi-before']
if len(cs)!=2:raise SystemExit('Need both old and new independent full-frame sources')
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',17)
def pos(e,x,y):
 ca=e['cam'];b=e['canvas'];return (b['x']+(x-ca['left'])*b['w']/ca['width'],b['y']+(y-ca['top'])*b['h']/ca['height'])
def bundle(e):
 out={}
 for hit in e['events']:
  if hit['type']=='hit' and hit['time']>=e['time']-.25 and hit.get('actorId')=='player':
   q=next((a['geometry'] for a in e['frames'] if a['uid']==hit['targetId']),None)
   co=None if not q else q.get('head');out.setdefault(hit['targetId'],[]).append({'move':hit['moveId'],'amount':hit.get('amount'),'t':hit['time'],'headWorld':co,'headPixel':list(pos(e,co['x'],co['y'])) if co else None})
 return out
out={'notes':'Matched genuine keyboard input. Rows are registered to player/victim world poses, not the digits. If a camera or pose is not identical the exact offsets are reported rather than declaring pixel equivalence.', 'scenes':[]}
cw,ch=430,260;sheet=Image.new('RGB',(2*cw+43,3*(ch+64)+46),'#141a21');draw=ImageDraw.Draw(sheet)
for j,p in enumerate(cs):draw.text((14+j*(cw+14),10),p,font=font,fill='#edc87e')
for i,k in enumerate(['previous','multiple','following']):
 row=[]
 for j,p in enumerate(cs):
  rr=next((r for r in recs if r['prefix']==p and r['event']['file'].endswith('-'+k+'.png')),None)
  if not rr:continue
  e=rr['event'];pr=e['player'];q=next((a['geometry'] for a in e['frames'] if a['uid']=='vault-1/mob0'),None);face=q.get('head') if q else None
  coord=pos(e,face['x'],face['y']) if face else pos(e,pr['x']+70,pr['y']-110)
  img=Image.open(root/e['file']).convert('RGB');x=max(0,min(img.width-cw,round(coord[0]-cw*.52)));y=max(0,min(img.height-ch,round(coord[1]-ch*.62)));top=42+i*(ch+64);left=14+j*(cw+14);sheet.paste(img.crop((x,y,x+cw,y+ch)),(left,top))
  draw.text((left,top+ch+5),f"{k}, t={e['time']:.5f}s / player {pr['pose']}",fill='#edf0f2',font=font)
  row.append({'source':e['file'],'t':e['time'],'sha256':hashlib.sha256((root/e['file']).read_bytes()).hexdigest(),'gameSha256':rr['log']['build']['sha256'],'viewport':list(img.size),'cam':e['cam'],'playerFootWorld':[pr['x'],pr['y'],pr['z']],'playerAction':pr['action'],'enemyHits':bundle(e),'cropBox':[x,y,x+cw,y+ch]})
 if len(row)==2:out['scenes'].append({'when':k,'sources':row,'deltaT':row[1]['t']-row[0]['t'],'maxCameraAbsDelta':max(abs(row[1]['cam'][key]-row[0]['cam'][key]) for key in row[0]['cam']),'maxPlayerFootDelta':max(abs(a-b)for a,b in zip(row[0]['playerFootWorld'],row[1]['playerFootWorld']))})
sheet.save(root/'06-combat-label-rsi.jpg',quality=94,optimize=True)
(root/'matched-rsi.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print([(r['when'],r['deltaT'],r['maxPlayerFootDelta'],r['maxCameraAbsDelta'])for r in out['scenes']])
