"""Native public-menu expedition + matched screen proofs in disposable processes/origins.
The main path starts with no save. Only the separate late-city smoke uses the checked-in Q1 save.
Pass two production build directories, output report directory and scratch JPG folder.
"""
import argparse,contextlib,functools,json,threading,time
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
ap=argparse.ArgumentParser(description=__doc__)
for k in ('before','after','out','raw'):ap.add_argument('--'+k,required=True,type=Path)
ap.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
cfg=ap.parse_args()
for path in (cfg.out,cfg.raw):path.mkdir(exist_ok=True,parents=True)
@contextlib.contextmanager
def serve(d):
 d=d.resolve()
 class Local(SimpleHTTPRequestHandler):
  def translate_path(self,url):
   rel=Path(super().translate_path(url)).relative_to(d)
   return str((root if rel.parts[:1]==('assets',) else d)/rel)
  def log_message(self,*_):pass
 with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Local,directory=d)) as server:
  assert server.server_port>5300
  threading.Thread(target=server.serve_forever,daemon=True).start()
  try:yield f'http://127.0.0.1:{server.server_port}/'
  finally:server.shutdown()
READ="""()=>{const api=window.__ASHEN__,s=api.snapshot(),p=s.combat?.player,art=p&&api.art().find(v=>v.uid===p.uid);
return {scene:s.scene,t:s.combat?.time,training:s.training,room:s.campaign?.run?.room,town:s.campaign?.town,
state:p&&{x:p.x,y:p.y,z:p.z,hp:p.hp,dir:p.dir},cel:art?.geometry.clip,hand:art?.geometry.hand,tip:art?.geometry.tip,
boss:s.combat?.enemies.filter(e=>!e.dead).map(e=>[e.uid,e.hp]),camera:api.framing?.()[0],paused:s.paused,interaction:s.interaction};}"""
def run(browser,url,side,city=False):
 ctx=browser.new_context(viewport={'width':1280,'height':720});page=ctx.new_page();errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
 if city:
  raw=(root/'tests/v2/fixtures/q1-native-mage-greyharbor.raw.json').read_text()
  page.add_init_script("if(!localStorage.ashen_oath_v2)localStorage.setItem('ashen_oath_v2',"+json.dumps(raw)+")")
 page.clock.install();page.goto(url,wait_until='networkidle');page.set_default_timeout(12000)
 if city:page.locator('#continueGame').click()
 else:
  page.locator('#newGame').click();page.locator('[data-class=swordsman]').click();page.locator('#beginJourney').click()
 page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!!window.__ASHEN__.snapshot().combat?.player")
 page.clock.pause_at(page.evaluate('Date.now()')+105)
 read=lambda:page.evaluate(READ)
 step=page.clock.run_for; step(300)
 held=set();shots={}
 def keys(want):
  for k in held-want:page.keyboard.up(k)
  for k in want-held:page.keyboard.down(k)
  held.clear();held.update(want)
 def go(x,y):
  origin=read()
  for _ in range(240):
   here=read();a=here['state']
   if not a or here.get('room')!=origin.get('room') or here['scene']!=origin['scene']:break
   dx=x-a['x'];dy=y-a['y'];want=set()
   if abs(dx)>7:want.add('KeyD' if dx>0 else 'KeyA')
   if abs(dy)>7:want.add('KeyS' if dy>0 else 'KeyW')
   if not want:break
   keys(want);step(45)
  keys(set());step(240)
 def shot(n):
  shots[n]=read();page.screenshot(path=cfg.raw/f'{side}-{n}.png',type='png')
 def waitroom(name):
  for _ in range(120):
   if read().get('room')==name and read().get('state') and read()['scene']=='Dungeon':return
   step(45);time.sleep(.012)
  raise AssertionError((read(),errors))
 if city:
  assert read()['town']=='greyharbor';shot('harbor-west');go(1080,463);shot('harbor-east')
 else:
  assert read()['town']=='sanctuary';shot('sanctuary-w');step(500);shot('sanctuary-breath');go(1048,459);shot('sanctuary-e')
  go(344,438);page.keyboard.press('KeyE');step(120);page.locator('[data-accept="q1"]').click();step(90);assert page.evaluate("window.__ASHEN__.snapshot().campaign.quests.q1==='active'");page.keyboard.press('Escape');step(120)
  page.keyboard.press('Tab');step(230);assert read()['scene']=='WorldMap';page.locator('[data-dungeon=rootcourt]').click();page.locator('#difficulty').select_option('standard');page.locator('#enterDungeon').click()
  waitroom('path');assert not read()['training']
  # Match snapshots by time from the natural encounter, not by texture or pose.
  for goal,n in ((.70,'path'),(1.42,'path-breath')):
   while read()['t']<goal:step(16)
   shot(n)
  for _ in range(550):
   gp=page.evaluate('window.__ASHEN__.snapshot().combat');a=gp['player'];assert not a['dead']
   es=[e for e in gp['enemies'] if not e['dead']]
   if not es:
    keys(set())
    if gp['complete']:break
    step(64);continue
   e=min(es,key=lambda e:abs(e['x']-a['x'])+1.3*abs(e['y']-a['y']));dx=e['x']-a['x'];dy=e['y']-a['y'];want=set()
   if abs(dx)>69 or dx*a['dir']< -2:want.add('KeyD' if dx>0 else 'KeyA')
   if abs(dy)>17:want.add('KeyS' if dy>0 else 'KeyW')
   keys(want);cd=a['cooldowns']
   if a['hp']<a['maxHp']*.54 and a['flasks'] and not cd.get('heal'):page.keyboard.press('KeyQ')
   elif abs(dx)<200 and abs(dy)<29 and dx*a['dir']>=0:
    if not a.get('action') and abs(dx)>100 and not cd.get('reed_wave'):page.keyboard.press('KeyP')
    elif not a.get('action') and abs(dx)<128 and not cd.get('cinder_slash'):page.keyboard.press('KeyU')
    elif abs(dx)<132:page.keyboard.press('KeyJ')
   step(65)
  keys(set());step(120);run=page.evaluate('window.__ASHEN__.snapshot().campaign.run')
  assert sorted(run['slain']['path'])==[f'path/mob{i}' for i in range(6)],run
  go(1177,449)
  if read().get('room')=='path':page.keyboard.press('KeyE')
  waitroom('kiln')
  while read()['t']<.58:step(16)
  shot('kiln')
  page.clock.resume();page.reload(wait_until='networkidle');page.locator('#continueGame').click()
  page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon' && window.__ASHEN__.snapshot().campaign.run.room==='kiln'")
  shots['saveReturn']={'room':'kiln','slain':run['slain']['path'],'earned':run['earned']}
 assert not errors,errors
 shots['errors']=errors;shots['renderer']=page.evaluate('window.__ASHEN__.renderer().renderer');ctx.close();return shots
report={}
with sync_playwright() as p:
 for side in ('before','after'):
  with serve(getattr(cfg,side)) as url:
   b=p.chromium.launch(headless=True,executable_path=cfg.chrome,args=['--use-angle=metal','--mute-audio'])
   report[side]={'fresh':run(b,url,side),'cityFixture':run(b,url,side,True)};b.close();print(side,'ok',flush=True)
assert report['before']['fresh']['saveReturn']==report['after']['fresh']['saveReturn']
(cfg.out/'native.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
def sheet(filename,titles):
 cols=2;w,h=640,360
 im=Image.new('RGB',(w*cols,(h+24)*len(titles)),(24,24,31));pen=ImageDraw.Draw(im)
 for row,(key,title) in enumerate(titles):
  for col,side in enumerate(('before','after')):
   pos=(col*w,row*(h+24))
   with Image.open(cfg.raw/f'{side}-{key}.png') as src:im.paste(src.convert('RGB').resize((w,h),Image.Resampling.LANCZOS),(pos[0],pos[1]+24))
   pen.text((pos[0]+7,pos[1]+5),side.upper()+'  /  '+title,fill='#e2d5bd')
 im.save(cfg.out/filename,quality=86,method=5)
sheet('expedition-AB.webp',[('sanctuary-w','Sanctuary / west'),('path','Rootcourt / Cinder Trail'),('kiln','Rootcourt / Abandoned Kiln')])
sheet('harbor-AB.webp',[('harbor-west','Greyharbor / west'),('harbor-east','Greyharbor / east')])
# Compare the same authored painting coordinates between two standing still frames.
# v1 did not expose the camera receipt; at the west spawn it used the original
# documented Backdrop projection (-24,-218; 1482 x 768 on a 768 x 512 image).
from PIL import ImageChops
evidence={};plate=Image.new('RGB',(880,364),'#171920');pen=ImageDraw.Draw(plate)
for idx,(name,states,region) in enumerate([
 ('Brazier',('sanctuary-w','sanctuary-breath'),(445,270,510,326)),
 ('Ragged banner',('path','path-breath'),(222,203,292,251))]):
 evidence[name]={}
 for j,side in enumerate(('before','after')):
  ss=report[side]['fresh'][states[0]]
  if side=='before':xx,yy,sx,sy=-24,-218,1482/768,768/512
  else:
   cam=ss['camera'];far=next(p for p in cam['planes'] if p['name']=='stage:far-paint')
   xx,yy=far['screenX'],far['screenY'];sx,sy=1482/768*cam['zoom'],768/512*cam['zoom']
  box=[round((xx+c*sx) if i%2==0 else (yy+c*sy)) for i,c in enumerate(region)]
  a,b=[Image.open(cfg.raw/f'{side}-{key}.png').convert('RGB').crop(box) for key in states]
  change=ImageChops.difference(a,b).convert('L').histogram()
  evidence[name][side]={'screenCrop':box,'changedAbove2':sum(change[3:]),'pixels':sum(change),'meanAbsLumaChannelDifference':round(sum(i*v for i,v in enumerate(change))/sum(change),3)}
  for n,frm in enumerate((a,b)):
   x=(j*2+n)*220;y=idx*182;pen.text((x+5,y+5),name+' / '+side+' / '+str(n+1),fill='#d7c197')
   frm.thumbnail((214,155));plate.paste(frm,(x+(220-frm.width)//2,y+24+(154-frm.height)//2))
plate.save(cfg.out/'living-paint.webp',quality=94,method=5)
(cfg.out/'paint-pixels.json').write_text(json.dumps(evidence,indent=2)+'\n')
