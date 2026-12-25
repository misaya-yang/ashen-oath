"""Measure an actual enemy projectile release against the displayed firing frame.
Fresh title -> Vault via keyboard/click; no save fixture, actor, projectile, or time-state writes.
"""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import argparse,json,math
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
spec=spec_from_file_location('crowd',Path(__file__).with_name('occlusion-crowd-browser.py'));crowd=module_from_spec(spec);spec.loader.exec_module(crowd)
p=argparse.ArgumentParser(description=__doc__)
for n in ('before','after','out'):p.add_argument('--'+n,required=True,type=Path)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
READ="""function(){
 const s=this.scene.getScenes(true).find(s=>s.sim),sn=s.sim.snapshot,c=s.cameras.main;
 const e=window.__ASHEN__.events().filter(e=>e.type==='projectile'&&e.phase==='release'&&e.kind==='enemy-bolt'&&s.sim.enemies.find(q=>q.uid===e.actorId)?.visualId==='vault-marksman').at(-1);
 if(!e)return {t:sn.time,p:sn.player.x};
 const foe=s.sim.enemies.find(q=>q.uid===e.actorId),v=s.actors.get(foe.uid).sprite,g=window.__ASHEN__.art().find(x=>x.uid===e.actorId).geometry;
 const ex=(g.source.emit[0]-g.originX)*v.scaleX*(v.flipX?-1:1),ey=(g.source.emit[1]-g.originY)*v.scaleY,t=v.rotation;
 const bow={x:v.x+Math.cos(t)*ex-Math.sin(t)*ey,y:v.y+Math.sin(t)*ex+Math.cos(t)*ey};
 const source={x:e.x,y:e.y-e.z},px=w=>[(w.x-c.scrollX-c.width*c.originX)*c.zoom+c.width*c.originX,(w.y-c.scrollY-c.height*c.originY)*c.zoom+c.height*c.originY];
 return {t:sn.time,releaseTime:e.time,p:sn.player.x,owner:foe.uid,move:e.moveId,phase:foe.action?.phase,id:e.id,feet:[foe.x,foe.y],face:e.dir,color:e.color,aim:[e.targetX,e.targetY],frame:g.frame,texture:v.texture.key,
  bow,source,dx:source.x-bow.x,dy:source.y-bow.y,bowPx:px(bow),sourcePx:px(source)};
}"""
outs={}
with sync_playwright() as pw:
 for side in ['before','after']:
  build=getattr(a,side).resolve()
  class H(SimpleHTTPRequestHandler):
   def translate_path(self,x):
    rel=Path(super().translate_path(x)).relative_to(build)
    return str((root if rel.parts[:1]==('assets',) else build)/rel)
   def log_message(self,*_):pass
  with ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=build)) as http:
   assert http.server_port>5300;Thread(target=http.serve_forever,daemon=True).start()
   b=pw.chromium.launch(executable_path=a.chrome,headless=True,args=['--use-angle=metal','--mute-audio'])
   ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();err=[]
   pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:err.append(r.url) if r.status>=400 else None)
   pg.clock.install(time='2026-12-11T15:45:00Z');pg.goto(f'http://127.0.0.1:{http.server_port}',wait_until='networkidle')
   pg.locator('#quickVault').click();pg.locator('[data-class=guardian]').click();pg.locator('[data-difficulty=standard]').click()
   pg.locator('#beginVault').focus();pg.clock.pause_at(pg.evaluate('Date.now()+190'));pg.keyboard.press('Enter')
   for _ in range(300):
    pg.clock.run_for(16)
    if pg.evaluate("window.__ASHEN__.snapshot().scene==='Dungeon' && !!window.__ASHEN__.snapshot().combat"):break
   else:raise AssertionError('Vault entry did not complete')
   cd=ctx.new_cdp_session(pg);game=crowd.game_object_id(cd)
   def obs():return cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':READ,'returnByValue':True})['result']['value']
   pg.keyboard.down('KeyD');held=True
   for _ in range(600):
    pg.clock.run_for(16);s=obs()
    if held and s['p']>483:held=False;pg.keyboard.up('KeyD')
    if 'bow' in s:break
   else:raise AssertionError(('no marksman shot',s))
   assert s['phase']=='active' and s['texture'].startswith('vault:') and 0<=s['t']-s['releaseTime']<.017 and not err,(s,err)
   s['errors']=err;outs[side]=s
   pg.screenshot(path=a.out/f'{side}-bolt.png');b.close();http.shutdown()
print(json.dumps(outs),flush=True)
old,new=outs['before'],outs['after']
for key in ('owner','move','feet','face','aim','frame','texture','releaseTime'):assert old[key]==new[key],(key,old[key],new[key])
assert math.hypot(old['dx'],old['dy'])>30 and math.hypot(new['dx'],new['dy'])<2,outs
(a.out/'bolts.json').write_text(json.dumps(outs,ensure_ascii=False,indent=2)+'\n')
sheet=Image.new('RGB',(700,227),'#111722');draw=ImageDraw.Draw(sheet)
for i,side in enumerate(['before','after']):
 r=outs[side];bx,by=r['bowPx'];left=max(0,min(930,round(bx)-175));top=max(0,min(510,round(by)-131))
 pic=Image.open(a.out/f'{side}-bolt.png').convert('RGB').crop((left,top,left+350,top+202))
 dots=ImageDraw.Draw(pic)
 for xy,col,rad in [(r['sourcePx'],'#fa6344',6),(r['bowPx'],'#66e8d0',4)]:
  x,y=xy[0]-left,xy[1]-top;dots.ellipse((x-rad,y-rad,x+rad,y+rad),outline=col,width=2)
 sheet.paste(pic,(350*i,23));draw.text((350*i+6,5),f'{side}   red: projectile   teal: drawn bow tip',fill='white')
sheet.save(a.out/'bolt-origin-AB.webp',quality=93)
