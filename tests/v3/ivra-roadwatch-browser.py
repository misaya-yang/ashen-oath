"""Native, clean-profile expedition; keyboard + public buttons only. No saved player, injected actions, or production origin."""
import argparse,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:5341/');p.add_argument('--out',type=Path,required=True)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
args=p.parse_args();args.out.mkdir(exist_ok=True,parents=True)
def write(name,obj): (args.out/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,args=['--use-angle=metal','--mute-audio'])
 ctx=b.new_context(viewport={'width':1280,'height':720});page=ctx.new_page();errors=[];missing=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
 page.set_default_timeout(14000);page.clock.install();page.goto(args.url,wait_until='networkidle')
 build=page.locator('[data-running-build]').get_attribute('data-running-build')
 page.locator('#newGame').click();page.locator('[data-class=mage]').click();page.locator('#beginJourney').click()
 page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!!window.__ASHEN__.snapshot().combat?.player")
 page.clock.pause_at(page.evaluate('Date.now()')+110)
 def advance(n=100):page.clock.run_for(n)
 def see():return page.evaluate("""()=>{const d=window.__ASHEN__,s=d.snapshot(),c=s.combat,p=c?.player,w=s.campaign;return {scene:s.scene,training:s.training,
  room:w.run?.room,route:w.route,defeated:w.defeated,q1:w.quests.q1??'available',inventory:w.inventory,desk:s.interaction,dialog:s.panels.at(-1)?.subject,
  open:s.panels.at(-1)?.kind,p:p&&{x:p.x,y:p.y,f:p.dir,h:p.hp,max:p.maxHp,flasks:p.flasks,cd:p.cooldowns,a:p.action?.id},
  es:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.uid,d:e.definitionId,x:e.x,y:e.y,h:e.hp,ai:e.aiState,act:e.action?.id,phase:e.action?.phase})),complete:c?.complete,time:c?.time,
  hits:d.events().filter(e=>e.type==='hit').length}}""")
 def waitscene(scene):
  for _ in range(220):
   v=see()
   if v['scene']==scene and (scene not in ['Town','Training','Dungeon'] or v.get('p')): return v
   advance(65);time.sleep(.006)
  raise AssertionError((scene,see(),errors))
 held=set()
 def move(want):
  for k in held-want:page.keyboard.up(k)
  for k in want-held:page.keyboard.down(k)
  held.clear();held.update(want)
 def towards(dx,dy,ex=8,ey=8):
  return ({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>ex else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>ey else set())
 def tap(k,n=100):page.keyboard.press(k);advance(n)
 def desk(name,x,y):
  for _ in range(180):
   v=see();h=v.get('desk') or {}
   if h.get('id')==name:break
   z=v['p'];move(towards(x-z['x'],y-z['y']));advance(78)
  move(set());advance(35);assert (see().get('desk') or {}).get('id')==name,(name,see());tap('KeyE')
 def shot(name):page.screenshot(path=str(args.out/name),type='jpeg',quality=82)
 assert (see()['desk'] or {}).get('id')=='keeper',see()
 desk('ivra',209,509);expect(page.locator('[data-ivra-guide=keeper]')).to_be_visible()
 first=page.locator('[data-ivra-greeting]').inner_text();page.get_by_role('button',name='问问林里的招式').click()
 expect(page.locator('[data-ivra-practice]')).to_be_visible();assert page.locator('.ivra-lesson kbd').all_text_contents()==['W','S','J']
 assert page.locator('.ivra-portrait img').evaluate('i=>i.complete&&i.naturalHeight>400')
 shot('01-newcomer.jpg');original=see()['inventory']
 page.set_viewport_size({'width':390,'height':844});advance(85)
 assert page.locator('.ivra-desk').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
 page.locator('[data-ivra-practice]').scroll_into_view_if_needed();expect(page.locator('[data-ivra-practice]')).to_be_in_viewport()
 shot('04-narrow-portrait.jpg');page.set_viewport_size({'width':1280,'height':720});advance(85)
 page.locator('[data-ivra-practice]').click();waitscene('Training');assert see()['training']
 page.get_by_role('button',name='结束演武').click();waitscene('Town');assert not see()['training'] and see()['inventory']==original and see()['q1']=='available'
 desk('ivra',209,509);page.locator('[data-ivra-guide=keeper]').click();advance(150);assert not see().get('open')
 shot('02-physical-chalk.jpg');desk('keeper',344,438);page.locator('[data-accept=q1]').click();tap('Escape');assert see()['q1']=='active'
 desk('ivra',209,509);active=page.locator('[data-ivra-greeting]').inner_text();assert active!=first
 page.locator('[data-ivra-guide=gate]').click();advance(90)
 desk('gate',1692,441);waitscene('WorldMap');page.locator('[data-dungeon=rootcourt]').click();page.locator('#difficulty').select_option('standard')
 page.locator('#enterDungeon').click();waitscene('Dungeon');rooms=[];counts={};top_hits=0;boss_min=None
 for i in range(2180):
  v=see();r=v.get('room')
  if v['scene']=='Results':break
  if v['scene']!='Dungeon' or not v.get('p'):move(set());advance(100);continue
  if r not in rooms:rooms.append(r);print('room',r,flush=True)
  z=v['p'];top_hits=max(top_hits,v['hits']);es=v['es'];keys=set()
  if es:
   for e in es:
    if e['d']=='cinderbow' and e.get('ai')=='松弦侧步':counts['bow-cross']=1+counts.get('bow-cross',0)
    if r=='chief':boss_min=e['h'] if boss_min is None else min(boss_min,e['h'])
   e=min(es,key=lambda e:abs(e['x']-z['x'])+1.65*abs(e['y']-z['y']));dx,dy=e['x']-z['x'],e['y']-z['y']
   if abs(dx)>125 or dx*z['f']<0 and abs(dx)>6:keys.add('KeyD' if dx>0 else 'KeyA')
   if abs(dy)>11:keys.add('KeyS' if dy>0 else 'KeyW')
   move(keys)
   if z['h']<z['max']*.60 and z['flasks'] and not z['cd'].get('heal') and not z.get('a'):page.keyboard.press('KeyQ')
   elif abs(dy)<50 and abs(dx)<395:
    if i%2==0 or not z.get('a'):
     k=next((k for k,m in [('KeyI','rime_bolt'),('KeyO','spark_chain'),('KeyU','cinder_bolt')] if not z['cd'].get(m)),'KeyJ') if not z.get('a') and i%3 else 'KeyJ'
     page.keyboard.press(k)
  else:
   target='kiln' if r=='path' else 'chief';px=1177;py=449 if r=='path' else 381
   h=v.get('desk') or {}
   if r!='chief' and h.get('id')==target and h.get('open'):move(set());tap('KeyE',95)
   elif r!='chief':move(towards(px-z['x'],py-z['y'],11,8))
   else:move(set())
  advance(94)
  if i%120==0:print('t',i,r,z['h'],len(es),round(z['x']),round(z['y']),boss_min,flush=True)
 move(set());result=see();assert result['scene']=='Results' and 'rootwarden' in result['defeated'],(result,rooms,boss_min)
 page.locator('#returnTown').click();waitscene('Town');desk('ivra',209,509)
 final=page.locator('[data-ivra-greeting]').inner_text();assert '赫尔' in final and final!=active;expect(page.locator('[data-ivra-guide=keeper]')).to_have_text('照路去交根誓印 ↗')
 shot('03-boss-return.jpg');assert see()['q1']=='ready'
 page.clock.resume()
 page.reload(wait_until='networkidle')
 page.locator('#continueGame').click()
 page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town' && !!window.__ASHEN__.snapshot().combat?.player")
 assert see()['q1']=='ready',see()
 assert not errors and not missing,(errors,missing)
 write('native.json',{'build':build,'freshMage':True,'difficulty':'standard','initialNearest':'keeper','tutorialKeys':['W','S','J'],'trainingInventoryPreserved':True,'narrowPortrait390':True,'initialLine':first,'questActiveLine':active,'afterFirstBoss':final,'q1After':'ready','q1AfterReload':'ready','rooms':rooms,'defeated':result['defeated'],'sampledHitEvents':top_hits,'bowCrossSamples':counts.get('bow-cross',0),'firstBossMinVisibleHp':boss_min,'pageErrors':errors,'missingResources':missing})
 b.close()
