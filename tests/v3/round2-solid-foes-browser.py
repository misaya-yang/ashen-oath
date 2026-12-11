"""Reproduce a live enemy fading in the same native endless input sequence, in two clean Chromium contexts.
No game commands or writes, save fixtures or managed user browser profiles. Read-only properties via CDP.
"""
import argparse,contextlib,functools,io,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[2]
spec=spec_from_file_location('crowd',Path(__file__).with_name('occlusion-crowd-browser.py'));crowd=module_from_spec(spec);spec.loader.exec_module(crowd)
p=argparse.ArgumentParser(description=__doc__)
for k in ['before','after','out']:p.add_argument('--'+k,required=True,type=Path)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
@contextlib.contextmanager
def serve(path):
 path=path.resolve()
 class Local(SimpleHTTPRequestHandler):
  def translate_path(self,url):
   rel=Path(super().translate_path(url)).relative_to(path)
   return str((base if rel.parts[:1]==('assets',) else path)/rel)
  def log_message(self,*args):pass
 with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Local,directory=path)) as h:
  assert h.server_port>5300;threading.Thread(target=h.serve_forever,daemon=True).start()
  try:yield f'http://127.0.0.1:{h.server_port}/'
  finally:h.shutdown()
READ="""function(){
 const s=this.scene.getScene('Dungeon'),p=s.sim.player,c=s.cameras.main,h=s.actors.get(p.uid),sil=s.children.getByName('actor:covered-player');
 const bodies=s.sim.enemies.filter(e=>!e.dead&&e.hp>0&&!(e.statuses.entering>0)&&!(e.statuses.stealth>0)).flatMap(e=>{
  const v=s.actors.get(e.uid);if(!v)return [];
  return [{uid:e.uid,hp:e.hp,phase:e.action?.phase??e.pose,alpha:v.sprite.alpha,inFront:v.sprite.depth>=h.sprite.depth,cover:v.obscuresHero,x:e.x,y:e.y}];});
 return {t:s.sim.snapshot.time,room:s.room?.sceneId,hero:[p.x,p.y,p.z],pixel:[(h.sprite.x-c.scrollX-640)*c.zoom+640,(h.sprite.y-c.scrollY-360)*c.zoom+360],
 silhouette:!!sil?.visible,bodies};
}"""
data={};marks={};primary=None
with sync_playwright() as pw:
 for side in ['before','after']:
  with serve(getattr(a,side)) as u:
   b=pw.chromium.launch(executable_path=a.chrome,headless=True,args=['--use-angle=metal','--mute-audio'])
   ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();errors=[]
   pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
   pg.clock.install(time='2026-12-11T14:00:00Z');pg.goto(u,wait_until='networkidle')
   pg.locator('#newGame').click();pg.locator('[data-class=guardian]').click();pg.locator('#beginJourney').click()
   pg.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
   pg.keyboard.press('Tab');pg.locator('#showDelves').click();pg.locator('[data-mode=endless]').click()
   pg.locator('#enterDelve').focus();pg.clock.pause_at(pg.evaluate('Date.now()+192'));pg.keyboard.press('Enter')
   for _ in range(240):
    pg.clock.run_for(16)
    if pg.evaluate("window.__ASHEN__.snapshot()?.scene==='Dungeon' && !!window.__ASHEN__.snapshot().combat?.player"):break
   else:raise AssertionError('fresh guard did not enter first endless room')
   cd=ctx.new_cdp_session(pg);game=crowd.game_object_id(cd)
   def read():return cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':READ,'returnByValue':True})['result']['value']
   rows=[];pg.keyboard.down('KeyD');frames={}
   for tick in range(1,96):
    if tick==20:pg.keyboard.up('KeyD')
    if tick in [24,35,53,68]:pg.keyboard.press('KeyI' if tick==24 else 'KeyJ')
    pg.clock.run_for(60)
    s=read();s['tick']=tick;rows.append(s)
    low=min((r['alpha'] for r in s['bodies']),default=1)
    if (side=='before' and (low<.83 or tick%6==0)) or (side=='after' and tick in marks) or tick%10==0:
     x,y=s['pixel'];x=max(0,min(928,round(x-176)));y=max(0,min(486,round(y-183)))
     frame=Image.open(io.BytesIO(pg.screenshot(type='png'))).crop((x,y,x+352,y+234)).convert('RGB')
     frames[tick]=frame
    if side=='before' and low<.78:
     e=min(s['bodies'],key=lambda v:v['alpha'])
     if primary is None:primary=e['uid']
   if side=='before':
    assert primary, ('did not reproduce old fade',min([v['alpha'] for s in rows for v in s['bodies']]))
    episode=[s for s in rows if s['tick'] in frames and any(v['uid']==primary and v['alpha']<.8 for v in s['bodies'])]
    picked=[episode[0]['tick'],episode[len(episode)//2]['tick'],min(episode,key=lambda s:min(v['alpha'] for v in s['bodies'] if v['uid']==primary))['tick']]
    picks=list(dict.fromkeys(picked))
    for k in picks:marks[k]={'before':frames[k]}
   else:
    for k in marks:marks[k]['after']=frames[k]
   assert not errors,errors
   samples=[v for s in rows for v in s['bodies']]
   if side=='after':assert all(abs(v['alpha']-1)<1e-7 for v in samples) and any(s['silhouette'] for s in rows),rows
   data[side]={'input':'fresh guard → endless; D for 1.14 s, I/J keypresses then wait','frames':len(rows),
    'eligibleBodySamples':len(samples),'minAlpha':min(v['alpha'] for v in samples),'samplesUnder0.8':sum(v['alpha']<.8 for v in samples),
    'heroSilhouetteFrames':sum(s['silhouette'] for s in rows),'errors':errors,'chosen':[s for s in rows if s['tick'] in marks]}
   ctx.close();b.close();print(side,data[side]['minAlpha'],data[side]['samplesUnder0.8'],data[side]['heroSilhouetteFrames'],flush=True)
sheet=Image.new('RGB',(len(marks)*352,2*259),'#1b1d23');draw=ImageDraw.Draw(sheet)
for i,(tick,images) in enumerate(marks.items()):
 for j,side in enumerate(('before','after')):
  snap=next(s for s in data[side]['chosen'] if s['tick']==tick);target=next(e for e in snap['bodies'] if e['uid']==primary)
  draw.text((i*352+5,j*259+5),f"{side} | input {tick*.06:.2f} s | foe alpha {target['alpha']:.2f}",fill='#ead2ae')
  sheet.paste(images[side],(i*352,j*259+24))
sheet.save(a.out/'live-overlap-AB.webp',quality=94)
(a.out/'live-overlap.json').write_text(json.dumps({'target':primary,**data},indent=2)+'\n')
