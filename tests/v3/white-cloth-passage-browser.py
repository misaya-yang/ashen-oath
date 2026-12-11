"""Use archived, game-written saves and native controls to deliver a letter and take the new door."""
import argparse,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

R=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__)
for k in ('url','chromium','output'):p.add_argument('--'+k,required=True)
a=p.parse_args();out=Path(a.output);out.mkdir(exist_ok=True,parents=True)
report={'errors':[],'steps':[]}
def record(s):
 report['steps'].append(s);print(s,flush=True)
def resume(b,name):
 cx=b.new_context(viewport={'width':1280,'height':720});pg=cx.new_page()
 pg.on('pageerror',lambda e:report['errors'].append(str(e)))
 pg.on('response',lambda r:report['errors'].append([r.status,r.url]) if r.status>=400 else None)
 raw=(R/'tests/v2/fixtures'/f'{name}.raw.json').read_text()
 pg.add_init_script(f"if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2',{json.dumps(raw)})")
 pg.goto(a.url,wait_until='networkidle');report['build']=pg.locator('[data-running-build]').get_attribute('data-running-build');pg.locator('#continueGame').click()
 pg.wait_for_function("['Town','Results','Dungeon'].includes(window.__ASHEN__.snapshot().scene)");return cx,pg
def desk(pg,id):
 pg.wait_for_function('id=>window.__ASHEN__.snapshot().interaction?.id===id',arg=id)
 pg.keyboard.press('KeyE');expect(pg.locator('[role=dialog] .spoken')).to_be_visible()
def snap(pg):return pg.evaluate('window.__ASHEN__.snapshot()')
def fight(pg):
 pg.clock.install();pg.clock.pause_at(pg.evaluate('new Date(Date.now()+150).toISOString()'))
 held=set();hit=0;last=-10;rooms=[]
 def holds(want):
  for k in held-want:pg.keyboard.up(k)
  for k in want-held:pg.keyboard.down(k)
  held.clear();held.update(want)
 for i in range(1800):
  v=pg.evaluate("""()=>{const d=window.__ASHEN__,s=d.snapshot(),c=s.combat,p=c?.player;return {scene:s.scene,paused:s.paused,
   room:s.campaign?.run?.room,proof:s.campaign?.claims['proof:belltower:original'],door:s.interaction,
   p:p&&{x:p.x,y:p.y,dir:p.dir,hp:p.hp,max:p.maxHp,flasks:p.flasks,cd:p.cooldowns,action:p.action?.id},
   es:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.uid,x:e.x,y:e.y,hp:e.hp})),
   hits:d.events().filter(e=>e.type==='hit').length}}""")
  if v['room']=='chief':
   holds(set());record({'route':rooms+['chief'],'inputSteps':i,'sampledHits':max(hit,v['hits'])});return
  if v['scene']!='Dungeon' or not v.get('p'):
   if v['scene']=='Results':raise AssertionError(('defeated',v))
   holds(set());pg.clock.run_for(80);continue
  if v['room'] not in rooms:rooms.append(v['room']);record({'entered':v['room'],'step':i})
  b=v['p'];es=v['es'];hit=max(hit,v['hits']);keys=set()
  if es:
   foe=min(es,key=lambda e:abs(e['x']-b['x'])+1.6*abs(e['y']-b['y']))
   dx=foe['x']-b['x'];dy=foe['y']-b['y']
   if abs(dx)>160 or dx*b['dir']<0 and abs(dx)>8:keys.add('KeyD' if dx>0 else 'KeyA')
   if abs(dy)>12:keys.add('KeyS' if dy>0 else 'KeyW')
   holds(keys)
   if b['hp']<b['max']*.6 and b['flasks'] and not b['cd'].get('heal') and not b['action']:pg.keyboard.press('KeyQ')
   elif abs(dx)<370 and abs(dy)<55:
    if not b['action'] and i-last>=3:
     k=next((k for k,id in [('KeyI','rime_bolt'),('KeyO','spark_chain'),('KeyU','cinder_bolt')] if not b['cd'].get(id)),'KeyJ')
     pg.keyboard.press(k);last=i
    else:pg.keyboard.press('KeyJ')
  else:
   pick=v.get('door') or {}
   if v['room']=='vestry' and not v.get('proof'):
    gx,gy=890,466
    if pick.get('id')=='bell_roll_note':
     holds(set());pg.keyboard.press('KeyE');pg.clock.run_for(100)
     if snap(pg)['campaign']['claims'].get('proof:belltower:original'):
      record({'retrieved':'第十三响原页'});continue
   else:
    gx,gy=1177,519
    if pick.get('kind')=='door' and pick.get('open') and pick.get('id') in ('vestry','chief'):
     if pick['id']=='chief':
      report['liveDoor']=pick['name'];pg.screenshot(path=out/'03-entrance.jpg',quality=82,type='jpeg')
     holds(set());pg.keyboard.press('KeyE');pg.clock.run_for(100);continue
   if abs(b['x']-gx)>10:keys.add('KeyD' if gx>b['x'] else 'KeyA')
   if abs(b['y']-gy)>8:keys.add('KeyS' if gy>b['y'] else 'KeyW')
   holds(keys)
  pg.clock.run_for(104)
  if i%160==0:print('step',i,v['room'],b['hp'],len(es),round(b['x']),round(b['y']),flush=True)
 raise AssertionError(('could not walk route',v))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox','--use-angle=metal'])
 cx,pg=resume(b,'root-receipt-pending-first-report')
 pg.locator('#returnTown').click();desk(pg,'keeper');pg.locator('[data-report="q1"]').click();pg.locator('[data-chapter-travel=q2]').click()
 desk(pg,'scribe');expect(pg.locator('[data-cloth-letter]')).to_be_visible()
 pg.screenshot(path=out/'01-letter.jpg',quality=82,type='jpeg');pg.locator('[data-cloth-letter]').click()
 expect(pg.locator('[data-cloth-receipt]')).to_contain_text('搬钟');pg.locator('[data-accept=q2]').click();record('第一章交付，灰港捎信，接第二章')
 pg.reload(wait_until='networkidle');pg.locator('#continueGame').click();desk(pg,'scribe')
 expect(pg.locator('[data-cloth-receipt]')).to_be_visible();assert not pg.locator('[data-cloth-letter]').count()
 pg.locator('[data-quest-route=q2]').click();expect(pg.get_by_text('弦生标出的搬钟梯',exact=True)).to_be_visible()
 pg.screenshot(path=out/'02-chart.jpg',quality=82,type='jpeg');pg.locator('#difficulty').select_option('explore');pg.locator('#enterDungeon').click()
 pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'");record('重载后口信和路线已记住')
 fight(pg)
 s=snap(pg)['campaign'];assert s['run']['path']==['market','vestry','chief'] and s['flags']['whiteClothStairWalked']
 assert s['claims']['proof:belltower:original'] and s['quests']['q2']=='active'
 report['path']=s['run']['path'];report['kills']=s['run']['slain'];report['endOfRouteHP']=snap(pg)['combat']['player']['hp']
 pg.clock.resume()
 pg.reload(wait_until='networkidle');pg.locator('#continueGame').click();pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
 assert snap(pg)['campaign']['flags']['whiteClothStairWalked'] and snap(pg)['campaign']['run']['room']=='chief'
 pg.screenshot(path=out/'04-arrival.jpg',quality=82,type='jpeg');record('重载后仍在钟室；首领存活，主线未提前交付');cx.close()
 # The same, real greyharbor save without the optional rescue never gains this affordance.
 cx,pg=resume(b,'q1-native-sword-greyharbor');desk(pg,'scribe');assert not pg.locator('[data-cloth-letter],[data-cloth-receipt]').count()
 record('未救援旧档：弦生仍给主线，不出现白布口信');cx.close();b.close()
assert not report['errors'],report['errors']
(out/'browser.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
