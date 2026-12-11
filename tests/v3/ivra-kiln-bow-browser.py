"""Same saved first kiln, same physical inputs, two isolated native Chrome contexts."""
import argparse,hashlib,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--before',required=True);p.add_argument('--after',required=True);p.add_argument('--out',required=True,type=Path)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=p.parse_args();a.out.mkdir(exist_ok=True,parents=True)
fixture=Path(__file__).resolve().parents[1]/'v2/fixtures/first-sword-kiln-rise-retreat.raw.json';raw=fixture.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='eadbc9641aa9d4816de9c9f3e0d57d4a1e517e6f44db35042dcb3a43b08e2a9e'
F=60
def sample(page):return page.evaluate("""()=>{const d=window.__ASHEN__,v=d.snapshot(),s=v.combat,p=s?.player,e=s?.enemies.find(e=>e.definitionId==='cinderbow');return {scene:v.scene,t:s?.time,p:p&&[p.x,p.y,p.dir,p.hp],
 bow:e&&[e.x,e.y,e.dir,e.aiState,e.action?.id,e.action?.phase,e.hp],events:d.events().filter(v=>v.actorId==='kiln/mob1'&&['projectile','action'].includes(v.type)).map(v=>[v.time,v.type,v.phase,v.moveId])}}""")
def run(browser,url,label,keys=None,grabs=None):
 ctx=browser.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();pg.clock.install()
 ctx.add_init_script("if(!sessionStorage.roadwatch){localStorage.setItem('ashen_oath_v2',"+json.dumps(raw.decode())+");sessionStorage.roadwatch='1';}")
 errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.goto(url,wait_until='networkidle');pg.locator('#continueGame').wait_for();pg.clock.pause_at(pg.evaluate('Date.now()')+100)
 pg.locator('#continueGame').focus();pg.keyboard.press('Enter')
 for _ in range(250):
  v=sample(pg)
  if v['scene']=='Dungeon' and v.get('bow'):break
  pg.clock.run_for(17);time.sleep(.006)
 assert v['scene']=='Dungeon' and v.get('bow')
 held=set();trail=[];tape=[];shots=[];first_cross=None;shot_indices=set(grabs or [])
 for i in range(130):
  v=sample(pg);z=v['p'];e=v['bow'];trail.append([i,round(v['t'],3),round(e[0],2),round(e[1],2),e[2],e[3],e[4],round(z[0],2),round(z[1],2)])
  if e[3]=='松弦侧步' and first_cross is None:first_cross=i
  if label=='after' and (i==first_cross or first_cross is not None and i in (first_cross+4,first_cross+9)):
   shot_indices.add(i)
  if i in shot_indices:
   pg.screenshot(path=str(a.out/(label+'-'+str(i).zfill(3)+'.jpg')),type='jpeg',quality=82);shots.append(i)
  if keys is not None:want=set(keys[i])
  else:
   dx=e[0]-z[0];dy=e[1]-z[1]
   want=({'KeyD'} if first_cross is None else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>13 else set())
   if first_cross is not None and i<first_cross+15:want=set()
  tape.append(sorted(want))
  for k in held-want:pg.keyboard.up(k)
  for k in want-held:pg.keyboard.down(k)
  held=want;pg.clock.run_for(F)
 assert not errors,errors
 data={'states':trail,'events':sample(pg)['events'],'shots':shots,'sourceStart':trail[0]}
 ctx.close();return tape,data
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chrome,args=['--use-angle=metal','--mute-audio'])
 tape,new=run(b,a.after,'after');print('new shots',new['shots'],flush=True)
 if not new['shots']:
  (a.out/'failed-trace.json').write_text(json.dumps(new,ensure_ascii=False));raise AssertionError('no recovery crossing')
 _,old=run(b,a.before,'before',tape,new['shots'])
 before=[x for x in old['states'] if x[5]=='松弦侧步'];after=[x for x in new['states'] if x[5]=='松弦侧步']
 assert not before and len(after)>=8,(len(before),len(after))
 start=after[0];seq=[start]
 for row in after[1:]:
  if row[0]!=seq[-1][0]+1:break
  seq.append(row)
 end=seq[-1]
 assert abs(end[2]-start[2])<.06 and abs(end[3]-start[3])>23,(start,end)
 beforearrow=[e for e in old['events'] if e[1]=='projectile'];afterarrow=[e for e in new['events'] if e[1]=='projectile']
 assert beforearrow and afterarrow and abs(beforearrow[0][0]-afterarrow[0][0])<.18,(beforearrow,afterarrow)
 o=old['states'];delta=lambda b,a:[round(a[2]-b[2],2),round(a[3]-b[3],2)]
 proof={'saveSha256':hashlib.sha256(raw).hexdigest(),'stepMilliseconds':F,'identicalKeySteps':len(tape),'firstArrowAtSeconds':{'before':round(beforearrow[0][0],3),'after':round(afterarrow[0][0],3)},'readWindow':{'first':start[1],'last':end[1]},'bowTravelInWindow':{'before':delta(o[start[0]],o[end[0]]),'after':delta(start,end)},'statesAtSameSteps':{'before':[o[i] for i in new['shots']],'after':[new['states'][i] for i in new['shots']]},'screenshotSteps':new['shots'],'pageErrors':[]}
 (a.out/'native-bow.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(json.dumps(proof,ensure_ascii=False));b.close()
