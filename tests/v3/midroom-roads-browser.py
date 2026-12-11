"""Earned saves -> town -> map -> two real room clears. Production snapshot/event reads only.
Deterministic fixed-tick browser clock; no character/scene edits, no debugging hooks or mutations."""
from pathlib import Path
import argparse,hashlib,json,time
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--url',default='http://127.0.0.1:5358/');ap.add_argument('--out',required=True,type=Path);ap.add_argument('--control',action='store_true');ap.add_argument('--case',choices=['water','snow','all'],default='all');ap.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');a=ap.parse_args()
a.out.mkdir(parents=True,exist_ok=True);root=Path(__file__).resolve().parents[2]
def route(b,mode):
 mage=mode=='water';file='mi7-mage-post-q3' if mage else 'ctq-swordsman-post-q4';dungeon='tidalwell' if mage else 'bonepass';wanted='sluice' if mage else 'trench'
 raw=(root/'tests/v2/fixtures'/(file+'.raw.json')).read_bytes()
 ctx=b.new_context(viewport={'width':1280,'height':720});ctx.add_init_script("if(!sessionStorage.midorder){localStorage.setItem('ashen_oath_v2',"+json.dumps(raw.decode())+");sessionStorage.midorder='1';}")
 pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.clock.install();pg.goto(a.url,wait_until='networkidle');pg.locator('#continueGame').click()
 pg.wait_for_function("window.__ASHEN__?.snapshot()?.scene==='Town'&&window.__ASHEN__.snapshot().combat?.player")
 pg.clock.pause_at(pg.evaluate('Date.now()')+140);step=lambda n:pg.clock.run_for(n)
 def shot(name):pg.screenshot(path=str(a.out/(mode+'-'+name+'.jpg')),type='jpeg',quality=80)
 def snap():return pg.evaluate("""()=>{const d=window.__ASHEN__,s=d.snapshot(),c=s.combat,p=c?.player,w=s.campaign;return {scene:s.scene,room:w.run?.room,location:s.interaction,t:c?.time,complete:c?.complete,q:c?.roomPressure,earn:w.run?.earned,
  p:p&&{x:p.x,y:p.y,hp:p.hp,total:p.maxHp,dir:p.dir,ac:p.action?.id,cd:p.cooldowns,flasks:p.flasks},
  es:c?.enemies.filter(e=>!e.dead).map(e=>({uid:e.uid,id:e.definitionId,x:e.x,y:e.y,hp:e.hp})),kills:w.run?.slain[w.run.room],events:d.events().filter(e=>e.kind==='field-order'||e.type==='hit'&&e.data?.snowCord).slice(-50).map(e=>({i:e.id,t:e.time,move:e.moveId,phase:e.phase,why:e.data?.cause,hp:e.amount,ward:e.data?.snowCord}))}}""")
 def wait(name):
  for _ in range(200):
   s=snap()
   if s['scene']==name and (name!='Dungeon' or s.get('p')):return
   step(70);time.sleep(.005)
  raise Exception((name,s))
 held=set()
 def hold(keys):
  for k in held-keys:pg.keyboard.up(k)
  for k in keys-held:pg.keyboard.down(k)
  held.clear();held.update(keys)
 def rays(dx,dy,reach=8):return ({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>reach else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>7 else set())
 pg.keyboard.press('Tab');wait('WorldMap');pg.locator('[data-dungeon='+dungeon+']').click();pg.locator('#difficulty').select_option('standard');pg.locator('#enterDungeon').click();wait('Dungeon')
 journal=[];receipts={}; before=None;after=None
 def fight(target):
  nonlocal before,after
  armed=False;savedbreak=False
  for i in range(1450):
   s=snap();p=s.get('p');es=s.get('es')or[];assert p and p['hp']>0 and s['scene']=='Dungeon',(mode,target,s);q=s.get('q')
   for e in s.get('events',[]):receipts[(s['room'],e['i'])]=e
   # Matched screenshot: identical initial input in each build, before tactics change player inputs.
   if s['room']==wanted and (not before):
    if mage and p['x']<340:hold({'KeyD'});step(65);continue
    hold(set())
    if s['t']<(1.43 if mage else .84):step(45);continue
    shot('read');before={'time':round(s['t'],3),'player':[round(p['x'],2),round(p['y'],2)],'q':q,'enemies':len(es)}
   if s['room']==wanted and q and q.get('stage')=='broken' and not savedbreak:
    shot('broken');savedbreak=True
   if s['complete']:
    hold(set());journal.append([s['room'],len(s.get('kills') or []),round(p['hp'])]);return
   if not es:hold(set());step(86);continue
   e=(next((e for e in es if e['uid']=='trench/mob2'),None) if target and not mage else None) or min(es,key=lambda e:abs(e['x']-p['x'])+1.6*abs(e['y']-p['y']))
   dx=e['x']-p['x'];dy=e['y']-p['y'];reach=158 if mage else 60
   keys=rays(dx,dy,reach)
   if p['dir']*dx<0 and abs(dx)>7:keys.add('KeyD' if dx>0 else 'KeyA')
   if mage and target and q and q['stage']=='tell' and not armed:
    keys=rays(0,(505 if q['far'] else 387)-p['y'],8)
    hold(keys);step(62);continue
   if mage and q and q.get('outcome')=='dry' and not armed:
    armed=True;shot('dry');after={'time':round(s['t'],3),'x':round(p['x'],2),'y':round(p['y'],2),'q':q}
   hold(keys)
   if p['hp']<p['total']*.58 and p['flasks'] and not p.get('ac') and not p['cd'].get('heal'):pg.keyboard.press('KeyQ')
   elif abs(dx)<(420 if mage else 173) and abs(dy)<50 and (i%2==0 or not p.get('ac')):
    choices=[('KeyI','rime_bolt'),('KeyO','spark_chain'),('KeyU','cinder_bolt')] if mage else [('KeyP','reed_wave'),('KeyU','cinder_slash'),('KeyI','sky_break')]
    k=next((k for k,id in choices if not p['cd'].get(id)),'KeyJ') if not p.get('ac') and i%3 else 'KeyJ';pg.keyboard.press(k)
   step(88)
  raise AssertionError((mode,'timeout',snap()))
 if mage:
  fight(False)
  for _ in range(260):
   s=snap()
   if s['room']=='sluice':break
   p=s['p'];i=s.get('location') or {};hold(rays(1177-p['x'],449-p['y']));step(70)
   if i.get('id')=='sluice':pg.keyboard.press('KeyE');step(70)
  hold(set());assert snap()['room']=='sluice',snap()
 fight(True);shot('cleared');s=snap();cs=list(receipts.values());assert not errors
 if not a.control:
  assert before['q'],(mode,before)
  if mage:assert any(e.get('phase')=='dry' and e.get('move')=='salt-sluice' for e in cs) and after,(mode,before,cs)
  else:assert any(e.get('phase')=='tied' for e in cs) and any(e.get('phase')=='severed' for e in cs),(mode,before,cs)
 else:assert not before['q'] and not cs
 result={'save':file,'sha256':hashlib.sha256(raw).hexdigest(),'control':a.control,'cleared':journal,'earned':s['earn'],'read':before,'avoided':after,'events':cs,'errors':errors}
 (a.out/(mode+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(mode,'passed',journal,len(cs),flush=True);ctx.close()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=a.chrome,args=['--use-angle=metal','--mute-audio'])
 for mode in (['snow','water'] if a.case=='all' else [a.case]):route(b,mode)
 b.close()
