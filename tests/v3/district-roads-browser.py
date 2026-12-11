"""Three earned campaign saves; visit each real outpost and play its field order
using only keyboard and buttons in ephemeral Chrome profiles."""
import argparse,json,time,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ar=argparse.ArgumentParser();ar.add_argument('--url',default='http://127.0.0.1:5348/');ar.add_argument('--out',required=True,type=Path);ar.add_argument('--case',choices=['rope','sounding','care','all'],default='all')
ar.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=ar.parse_args();a.out.mkdir(parents=True,exist_ok=True)
ROOT=Path(__file__).resolve().parents[2];towns=json.loads((ROOT/'src/data/world-content.json').read_text())['towns']
specs={'rope':('q1-native-mage-greyharbor','greyharbor','smith','scribe','bell_wax','waxarchive','press','佟叔'),
'sounding':('native-first-moonquay-mage-natural','moonquay','merchant','pilot','lantern_book','lastferry','pier','竹湾'),
'care':('ctq-swordsman-post-q4','frostwatch','mentor','standard',None,'bonepass','trench','绒枝')}
def run(browser,service):
 file,town,station,host,quest,dungeon,room,proper=specs[service];raw=(ROOT/('tests/v2/fixtures/'+file+'.raw.json')).read_bytes()
 ctx=browser.new_context(viewport={'width':1280,'height':720});ctx.add_init_script("if(!sessionStorage.districtReview){localStorage.setItem('ashen_oath_v2',"+json.dumps(raw.decode())+");sessionStorage.districtReview='1';}")
 pg=ctx.new_page();pg.set_default_timeout(12000);errors=[];pg.on('pageerror',lambda err:errors.append(str(err)));pg.clock.install()
 pg.goto(a.url,wait_until='networkidle');stamp=pg.locator('[data-running-build]').get_attribute('data-running-build');pg.locator('#continueGame').click()
 pg.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!!window.__ASHEN__.snapshot().combat?.player")
 pg.clock.pause_at(pg.evaluate('Date.now()')+120)
 def step(n=100):pg.clock.run_for(n)
 def snap():return pg.evaluate("""()=>{const d=window.__ASHEN__,s=d.snapshot(),c=s.combat,w=s.campaign,p=c?.player;return {scene:s.scene,open:s.panels.at(-1)?.kind,npc:s.panels.at(-1)?.subject,desk:s.interaction,room:w.run?.room,camp:w.town,items:w.inventory,quests:w.quests,events:w.run?.events,flags:w.flags,claims:w.claims,t:c?.time,complete:c?.complete,zone:c?.zones.map(z=>[z.owner,z.kind,z.targetX,z.targetY]),shots:c?.projectiles.filter(z=>z.owner!=='player').map(z=>[z.owner,z.vx,z.vy]),p:p&&{x:p.x,y:p.y,f:p.dir,h:p.hp,total:p.maxHp,flasks:p.flasks,cd:p.cooldowns,ac:p.action?.id},foes:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.definitionId,uid:e.uid,x:e.x,y:e.y,h:e.hp,move:e.action?.id,phase:e.action?.phase,temp:e.statuses.temporary||0})),hit:d.events().filter(z=>z.type==='hit').length}}""")
 def shot(name):pg.screenshot(path=str(a.out/(service+'-'+name+'.jpg')),type='jpeg',quality=78)
 held=set()
 def hold(s):
  for k in held-s:pg.keyboard.up(k)
  for k in s-held:pg.keyboard.down(k)
  held.clear();held.update(s)
 def direction(dx,dy,ex=8,ey=6):return ({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>ex else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>ey else set())
 def arrive(id,xy,push=True):
  x,y=xy
  for j in range(290):
   s=snap();nearest=s.get('desk') or {}
   if nearest.get('id')==id and (not push or ((s['p']['x']-x)**2+(1.5*(s['p']['y']-y))**2)**.5<94):break
   p=s.get('p');assert p,(id,s);hold(direction(x-p['x'],y-p['y']));step(74)
  hold(set());step(34);assert (snap().get('desk') or {}).get('id')==id,(id,snap())
  if push:pg.keyboard.press('KeyE');step(100)
 def talk(id):
  v=towns[town]['peoplePositions'][id];arrive(id,(v['x'],v['y']));assert snap()['npc']==id
 def scene(id):
  for _ in range(240):
   s=snap()
   if s['scene']==id and (id not in ['Town','Dungeon'] or s.get('p')):return
   step(60);time.sleep(.004)
  raise AssertionError((id,snap()))
 step(450)
 pg.locator('[data-lamplighter-hud]').click();step(140)
 pg.get_by_text('问问本地帮手').click();step(200)
 task=pg.locator('[data-ivra-task]').inner_text()
 expect(pg.locator('[data-ivra-service='+station+']')).to_be_visible()
 shot('ivra')
 pg.keyboard.press('Escape');step(150)
 talk('smith');step(350);smith={'rope':'佟叔','sounding':'鹭砂','care':'冬钉'}[service]
 assert smith in pg.locator('[role=dialog]').inner_text()
 shot('smith')
 print(stamp,town,task,smith,flush=True)
 pg.keyboard.press('Escape');step(150)
 talk(station);box=pg.locator('[data-district-service='+service+']');expect(box).to_be_visible()
 assert proper in pg.locator('[role=dialog]').inner_text();assert box.locator('img').evaluate('i=>i.complete&&i.naturalHeight>=450')
 pg.locator('[data-district-action='+service+']').click();step(88);shot('resident');pg.keyboard.press('Escape');step(90)
 # A physical meeting with the chapter lead, not a menu assignment.
 talk(host);shot('quest-lead')
 if quest:pg.locator('[data-accept='+quest+']').click()
 pg.keyboard.press('Escape');step(90);shot('town');pg.keyboard.press('Tab');scene('WorldMap')
 pg.locator('[data-dungeon='+dungeon+']').click();pg.locator('#difficulty').select_option('standard');pg.locator('#enterDungeon').click();scene('Dungeon')
 assert snap()['room']==room
 playerIsMage=service!='care';kinds=set();first=None;summoned=False;forkTells=0;forkV=[];first_special_time=None;hit=0
 for i in range(950):
  s=snap();p=s.get('p');assert s['scene']=='Dungeon' and p and p['h']>0,(service,i,s)
  es=s.get('foes') or [];kinds.update(e['id'] for e in es);hit=max(hit,s['hit'])
  if es and first is None:first=[e['id'] for e in es]
  if any(e['id']=='wick_echo' for e in es):summoned=True
  special=next((e for e in es if e['id'] in ['wick_choirmaster','moon_fork']),None)
  if special and first_special_time is None:first_special_time=s['t']
  if special:
   rays=[z for z in s['zone'] if z[0]==special['uid'] and z[1]=='tell-bolt']
   fork=[z for z in s['shots'] if z[0]==special['uid']]
   if len(rays)>=2 and forkTells==0 and service=='sounding':forkTells=len(rays);shot('two-real-lines')
   if len(fork)>=2 and not forkV:forkV=[[round(z[1],2),round(z[2],2)] for z in fork]
   if service=='rope' and summoned and not (a.out/'rope-paper-hound.jpg').exists():shot('paper-hound')
  if not es:
   hold(set())
   if s['complete']:break
   step(90);continue
  e=min(es,key=lambda e:abs(e['x']-p['x'])+1.5*abs(e['y']-p['y']))
  dx=e['x']-p['x'];dy=e['y']-p['y'];stepx=143 if playerIsMage else 61
  keys=({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>stepx or dx*p['f']<0 and abs(dx)>5 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>12 else set())
  hold(keys)
  waiting=special and (service=='rope' and not summoned or service=='sounding' and not forkV) and s['t']-first_special_time<4.8 and p['h']>p['total']*.65
  if p['h']<p['total']*.66 and p['flasks'] and not p.get('ac') and not p['cd'].get('heal'):pg.keyboard.press('KeyQ')
  elif not waiting and abs(dx)<(405 if playerIsMage else 176) and abs(dy)<49 and (i%2==0 or not p.get('ac')):
   load=[('KeyI','rime_bolt'),('KeyO','spark_chain'),('KeyU','cinder_bolt')] if playerIsMage else [('KeyP','reed_wave'),('KeyU','cinder_slash'),('KeyI','sky_break')]
   k=next((k for k,m in load if not p['cd'].get(m)),'KeyJ') if not p.get('ac') and i%3 else 'KeyJ';pg.keyboard.press(k)
  step(97)
  if i%150==0:print(service,i,round(s['t']),p['h'],[e['id'] for e in es],flush=True)
 hold(set());assert snap()['complete'],snap()
 checks={'sourceSave':file,'sha256':hashlib.sha256(raw).hexdigest(),'town':town,'resident':proper,'mission':dungeon,'room':room,'firstWave':first,'enemyIds':sorted(kinds),'sampledHits':hit}
 if service=='rope':
  assert summoned,(checks,snap());arrive('stamp',(790,386));assert snap()['events']['stamp']
  arrive('hoisted-deposition',(963,489));proof=snap()['events'];assert proof['deposition'];shot('returned-evidence')
  arrive('chief',(1177,519));
  for _ in range(85):
   if snap().get('room')=='chief':break
   step(70)
  assert snap().get('room')=='chief';checks.update(paperHoundSummoned=summoned,tookCopperStamp=True,tookWitnessCopy=True,actualNextRoom='chief')
 elif service=='sounding':
  assert first and 'moon_fork' in first and 'brineknight' not in first and 'brineknight' in kinds and forkTells>=2 and len(forkV)>=2 and forkV[0][1]!=forkV[1][1],(checks,forkTells,forkV)
  checks.update(firstTelegraphCount=forkTells,simultaneousForkVelocities=forkV)
 else:
  old=snap()['items'].get('ember_vial',0);arrive('field-dressing',(802,510));s=snap();assert s['items'].get('ember_vial')==old+1 and s['claims'].get('district:medicine'),(old,s)
  pg.keyboard.press('KeyE');step(90);assert snap()['items']['ember_vial']==old+1;shot('cache');checks.update(vialsBefore=old,vialsAfter=old+1,repeatedInteractionGaveNothing=True)
 assert not errors;checks['pageErrors']=errors;(a.out/(service+'.json')).write_text(json.dumps(checks,ensure_ascii=False,indent=2)+'\n');print('done',service,checks,flush=True);ctx.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chrome,args=['--use-angle=metal','--mute-audio'])
 for service in (list(specs) if a.case=='all' else [a.case]):run(b,service)
 b.close()
