"""Real WebGL in fresh profiles. Resume actual campaign checkpoints via Continue.
No actor/room writes. The deterministic browser clock matches game poses, not FPS.
"""
import argparse,contextlib,functools,io,json,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
spec=spec_from_file_location('crowd',Path(__file__).with_name('occlusion-crowd-browser.py'))
crowd=module_from_spec(spec);spec.loader.exec_module(crowd)
p=argparse.ArgumentParser(description=__doc__)
for v in ['before','after','before-manifest','output']:p.add_argument('--'+v,type=Path,required=True)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=p.parse_args();a.output.mkdir(exist_ok=True,parents=True)
@contextlib.contextmanager
def serve(build,baseline):
 b=build.resolve()
 class Handler(SimpleHTTPRequestHandler):
  def translate_path(self,url):
   rel=Path(super().translate_path(url)).relative_to(b)
   if baseline and str(rel)=='assets/manifest-v2.json':return str(a.before_manifest.resolve())
   return str((root if rel.parts[:1]==('assets',) else b)/rel)
  def log_message(self,*_):pass
 with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=b)) as h:
  assert h.server_port>5300
  threading.Thread(target=h.serve_forever,daemon=True).start()
  try:yield f'http://127.0.0.1:{h.server_port}/'
  finally:h.shutdown()

READ="""function(){
 const s=this.scene.getScenes(true).find(s=>s.sim)??this.scene.getScenes(true).at(-1);
 const children=s.children.list;const plate=children.find(v=>v.name==='rootcourt:oath-chapel');
 const c=s.sim?.snapshot,b=c?.enemies.find(a=>a.uid==='chief/chief');
 return {room:s.room?.sceneId??null,reg:s.registry.get('ash:paintedRoom'),scene:s.sys.settings.key,
 resident:s.textures.exists('bg:herl-rootcourt'),plate:plate?[plate.x,plate.y,plate.displayWidth,plate.displayHeight,plate.depth,plate.scrollFactorX]:null,
 light:!!children.find(x=>x.name==='stage:receiving-light'),near:children.filter(x=>x.name?.startsWith('stage:near-')).map(v=>[v.name,v.scrollFactorX,v.depth]),
 sky:children.some(v=>v.name==='stage:far-paint'),boss:b?{hp:b.hp,x:b.x,y:b.y,pose:b.pose,action:b.action?.id??null,phase:b.action?.phase??null}:null,
 hero:c?[c.player.x,c.player.y,c.player.hp]:null,sim:c?.time??null,tells:c?.zones.filter(z=>z.owner===b?.uid&&z.kind.startsWith('tell')).map(z=>z.kind)??[]};
}"""
def run(browser,url,side,fixture,mode):
 cx=browser.new_context(viewport={'width':1280,'height':720});pg=cx.new_page();errs=[];requests=[]
 pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:errs.append([r.status,r.url]) if r.status>=400 else None)
 pg.on('request',lambda r:requests.append(r.url) if r.url.endswith('herl-rootcourt-stage.webp') else None)
 raw=(root/'tests/v2/fixtures'/fixture).read_text()
 pg.add_init_script("if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2',"+json.dumps(raw)+")")
 pg.clock.install(time='2026-12-11T15:45:00Z')
 pg.goto(url,wait_until='networkidle');pg.locator('#continueGame').focus()
 assert not requests,('room art fetched during title/boot',requests)
 pg.clock.pause_at(pg.evaluate('Date.now()+192'));pg.keyboard.press('Enter')
 for _ in range(400):
  pg.clock.run_for(16)
  if pg.evaluate("window.__ASHEN__?.snapshot().scene==='Dungeon' && !!window.__ASHEN__?.snapshot().combat"):break
 else:raise AssertionError('did not resume '+' '+fixture)
 cd=cx.new_cdp_session(pg);game=crowd.game_object_id(cd)
 def obs():return cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':READ,'returnByValue':True})['result']['value']
 start=obs();result={'start':start,'requests':len(requests)}
 if mode=='boss':
  assert start['boss'] and start['room']=='d_rootcourt_chief'
  if side=='after':
   assert start['plate']==[0,0,1420,720,-1000,1] and len(requests)==1 and start['reg']==start['room']
   assert start['light'] and len(start['near'])>=2 and all(v[1]>1 for v in start['near']),start
  else:assert start['sky'] and not start['plate'] and not requests
  pg.keyboard.down('KeyD')
  for i in range(175):
   pg.clock.run_for(16);r=obs()
   if r['hero'][0]>=490:pg.keyboard.up('KeyD')
   if r['boss']['phase']=='startup' and r['tells'] and r['hero'][0]>320 and r['sim']>1.5:break
  else:raise AssertionError(('no shared committed boss tell',r))
  result['tell']=r
  pg.screenshot(path=a.output/(side+'-windup.png'),type='png');pg.keyboard.up('KeyD')
  pg.keyboard.press('Escape');pg.locator('button',has_text='保存并返回标题').focus();pg.keyboard.press('Enter')
  for _ in range(200):
   pg.clock.run_for(45);r=obs()
   if r['scene']=='Title':break
  assert r['scene']=='Title' and not r['resident'] and not r['plate'],r
  result['exit']=r
 else:
  assert not requests and not start['resident'] and not start['plate']
  if side=='after':assert start['room']==start['reg'],start
 assert not errs,errs
 result['errors']=errs;cx.close();return result
out={}
with sync_playwright() as pw:
 for side in ['before','after']:
  with serve(getattr(a,side),side=='before') as url:
   browser=pw.chromium.launch(headless=True,executable_path=a.chrome,args=['--use-angle=metal','--mute-audio'])
   out[side]={m:run(browser,url,side,f,m) for m,f in [('boss','first-rootcourt-chief-thorn.raw.json'),('path','first-rootcourt-path-entry.raw.json'),('vestry','first-sword-bell-vestry-natural-cpu.raw.json')]}
   browser.close()
assert out['before']['boss']['tell']['boss']==out['after']['boss']['tell']['boss']
assert out['before']['boss']['tell']['tells']==out['after']['boss']['tell']['tells']
assert out['before']['boss']['tell']['hero']==out['after']['boss']['tell']['hero']
(a.output/'native.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
sheet=Image.new('RGB',(960,1124),'#0f1318');labels=ImageDraw.Draw(sheet)
for n,side in enumerate(['before','after']):
 labels.text((8,562*n+4),('e5a85f2: shared Ashwood forest' if side=='before' else 'Herl: Oath Chapel, following the same attack tell'),fill='white')
 sheet.paste(Image.open(a.output/(side+'-windup.png')).convert('RGB').resize((960,540),Image.Resampling.LANCZOS),(0,562*n+20))
sheet.save(a.output/'chief-AB.webp',quality=89,method=6)
print(json.dumps(out,ensure_ascii=False))
