"""Wall-clock (unaltered requestAnimationFrame) and hitstop / live key-to-action audit.
Production builds served on separate random loopback ports; no player save, debug mutation or time mocking.
"""
import argparse,contextlib,functools,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from importlib.util import spec_from_file_location,module_from_spec
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
spec=spec_from_file_location('crowd',Path(__file__).with_name('occlusion-crowd-browser.py'));crowd=module_from_spec(spec);spec.loader.exec_module(crowd)
pa=argparse.ArgumentParser(description=__doc__)
pa.add_argument('--build',required=True,type=Path);pa.add_argument('--out',required=True,type=Path);pa.add_argument('--repeats',type=int,default=1)
pa.add_argument('--mode',choices=['drill','campaign'],default='drill')
pa.add_argument('--expect-atlas',action='store_true',help='Fail if the candidate rasterizes/uploads a hit label or its readout is no longer BitmapText')
pa.add_argument('--readout',action='store_true',help='Separate untimed pass: save an actual damage-number crop after J1')
pa.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=pa.parse_args();a.out.mkdir(exist_ok=True,parents=True)
@contextlib.contextmanager
def serve(path):
 path=path.resolve()
 class Local(SimpleHTTPRequestHandler):
  def translate_path(self,url):
   rel=Path(super().translate_path(url)).relative_to(path);return str((root if rel.parts[:1]==('assets',) else path)/rel)
  def log_message(self,*_):pass
 with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Local,directory=path)) as h:
  assert h.server_port>5300;threading.Thread(target=h.serve_forever,daemon=True).start()
  try:yield f'http://127.0.0.1:{h.server_port}/'
  finally:h.shutdown()
INIT="""(()=>{const known=new WeakSet(),g={ink:0,upload:0,repaint:0},audit=window.paceRead={g,keys:[],rows:[],events:[],starts:[],input:false};
 const real=CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText=function(s,...args){if(/^(?:[0-9]+!?|格挡 [0-9]+|破势!|精准格挡!)$/.test(s)){known.add(this.canvas);g.ink++}return real.call(this,s,...args)};
 for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!C)continue;
  for(const n of ['texImage2D','texSubImage2D']){const orig=C.prototype[n];C.prototype[n]=function(...args){if(args.some(x=>typeof x==='object'&&x&&known.has(x)))g.upload++;return orig.apply(this,args)}}
 }
 window.addEventListener('keydown',e=>{if(audit.input&&['KeyJ','KeyU','KeyI','KeyO','KeyP','KeyK'].includes(e.code))audit.keys.push({k:e.code,ms:performance.now(),sim:audit.live?.time,stop:audit.live?.freezeFrames??0})},true);
})()"""
BIND="""function(){
 const s=this.scene.getScenes(true).find(s=>s.sim),sim=s.sim,a=window.paceRead;a.live=sim;
 let lastAction=null,g=a.g,latest=null;
 const old=s.sim.drainEvents;s.sim.drainEvents=function(...args){const ev=old.apply(this,args);
  if(a.input){const ms=performance.now();for(const e of ev){if((e.type==='hit'||e.type==='action')&&e.actorId==='player')a.events.push({ms,t:e.time,type:e.type,id:e.moveId,phase:e.phase,feel:e.data?.feel,target:e.targetId,amount:e.amount,stop:sim.freezeFrames,slow:sim.slowMs})}}
  return ev;};
 const label=s.children.getByName('impact:damage-number');if(label?.updateText){const proto=Object.getPrototypeOf(label),orig=proto.updateText;proto.updateText=function(...args){if(this.name==='impact:damage-number'||this.name==='impact:poise-break')g.repaint++;return orig.apply(this,args);};}
 function frame(ts){
  if(!a.input){requestAnimationFrame(frame);return}
  const start=sim.current;if(start&&start!==lastAction)a.starts.push({t:performance.now(),id:start.motion.id,sim:sim.time});lastAction=start;
  const r={t:ts,sim:sim.time,dt:latest?ts-latest.t:0,stop:sim.freezeFrames,slow:sim.slowMs,scale:sim.slowScale,
   x:sim.player.x,hp:sim.player.hp,ms:s.game.loop.rawDelta,ink:g.ink,upload:g.upload,repaint:g.repaint};
  latest=r;a.rows.push(r);if(!a.done)requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);return true;
}"""
READOUT="""function(){
 const s=this.scene.getScenes(true).find(s=>s.sim),c=s.cameras.main;
 const n=s.children.list.find(o=>o.visible&&o.name==='impact:damage-number'&&o.text);
 if(!n)return null;
 return {type:n.type,text:n.text,x:(n.x-c.scrollX-c.width*c.originX)*c.zoom+c.width*c.originX,
 y:(n.y-c.scrollY-c.height*c.originY)*c.zoom+c.height*c.originY,w:n.displayWidth,h:n.displayHeight,zoom:c.zoom};
}"""
def entry(pg,mode):
 pg.goto(url,wait_until='networkidle')
 if mode=='drill':
  pg.get_by_role('button',name='进入演武场',exact=False).click();pg.locator('[data-practice-class=swordsman]').click();will='Training'
 else:
  pg.locator('#newGame').click();pg.locator('[data-class=swordsman]').click();pg.locator('#beginJourney').click();pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'");pg.keyboard.press('KeyE');pg.locator('[data-accept=q1]').click();pg.keyboard.press('Escape');pg.wait_for_timeout(160);pg.keyboard.press('Tab');pg.wait_for_function("window.__ASHEN__.snapshot().scene==='WorldMap'");pg.wait_for_timeout(180)
  pg.locator('[data-dungeon=rootcourt]').click();pg.locator('#difficulty').select_option('standard');pg.locator('#enterDungeon').click();will='Dungeon'
 pg.wait_for_function(f"window.__ASHEN__.snapshot().scene==='{will}' && !!window.__ASHEN__.snapshot().combat")
def main(pg,cx):
 errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:errs.append([r.status,r.url]) if r.status>=400 else None)
 pg.add_init_script(INIT);entry(pg,a.mode);renderer=pg.evaluate('window.__ASHEN__.renderer()')
 cd=cx.new_cdp_session(pg);game=crowd.game_object_id(cd);o=cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':BIND,'returnByValue':True});assert o['result']['value'],o
 pg.wait_for_timeout(330);pg.evaluate('paceRead.input=true');pg.wait_for_timeout(450)
 # Initial enemy anchoring is through real movement; no teleport/fixtures.
 if a.mode=='drill':
  pg.keyboard.down('KeyD');pg.wait_for_function("paceRead.live.player.x>=391");pg.keyboard.up('KeyD')
 else:
  pg.keyboard.down('KeyD');pg.wait_for_function("paceRead.live.player.x>=275");pg.keyboard.up('KeyD')
 pg.wait_for_timeout(90)
 pg.keyboard.press('KeyJ',delay=13)
 pg.wait_for_function("paceRead.live.freezeFrames>0 && paceRead.events.some(e=>e.type==='hit' && e.id==='ground_1')",timeout=750)
 if a.readout:
  assert a.mode=='drill'
  pg.wait_for_timeout(45)
  lab=cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':READOUT,'returnByValue':True})['result']['value']
  assert lab and lab['w']>8 and lab['h']>8 and lab['text'].isdigit(),lab
  pg.screenshot(path=str(a.out/'readout.png'),clip={'x':round(lab['x'])-105,'y':round(lab['y'])-43,'width':210,'height':165})
  assert not errs,errs
  return lab
 pg.keyboard.press('KeyJ',delay=12)
 for k in ['KeyU','KeyJ','KeyJ','KeyJ','KeyI','KeyJ','KeyJ','KeyJ','KeyJ','KeyO','KeyJ','KeyJ','KeyJ','KeyP','KeyJ','KeyJ','KeyJ','KeyJ','KeyU','KeyJ']:
  pg.wait_for_timeout(154);pg.keyboard.press(k,delay=14)
 pg.wait_for_timeout(550);pg.evaluate('paceRead.done=true');pg.wait_for_timeout(30)
 d=pg.evaluate("()=>{const a=paceRead;return {rows:a.rows,keys:a.keys,starts:a.starts,events:a.events}}")
 assert not errs,errs;d.update(renderer=renderer,errors=errs,mode=a.mode);return d
def summary(d):
 rows,keys=d['rows'],d['keys']
 intervals=sorted(r['dt'] for r in rows if r['dt']>0)
 hits=[e for e in d['events'] if e['type']=='hit']
 starts=[e for e in d['events'] if e['type']=='action' and e['phase']=='start']
 assert len(keys)>=2 and all(k['k']=='KeyJ' for k in keys[:2]) and keys[1]['stop']>0,keys[:2]
 assert [s['id'] for s in starts[:2]]==['ground_1','ground_2'],starts[:2]
 assert [h['id'] for h in hits[:2]]==['ground_1','ground_2'] and hits[0]['target']==hits[1]['target'],hits[:2]
 p95=intervals[(95*len(intervals)+99)//100-1]
 return {'raf_intervals':len(intervals),'raf_p95_ms':round(p95,1),'raf_max_ms':round(intervals[-1],1),
         'raf_gt20_ms':sum(v>20 for v in intervals),'hits':len(hits),'primary_hits':sum(h['id'].startswith('ground_') for h in hits),
         'stop_active_samples':sum(r['stop']>0 for r in rows),
         'confirmed_frozen_intervals':sum(r['stop']>0 and q['sim']==r['sim'] for r,q in zip(rows,rows[1:])),
         'running_slow_samples':sum(r['slow']>0 and not r['stop'] for r in rows),
         'sim_elapsed_s':round(rows[-1]['sim']-rows[0]['sim'],4),
         'input2_during_stop':keys[1]['stop'],'input2_to_action2_wall_ms':round(starts[1]['ms']-keys[1]['ms'],1),
         'action1_to_action2_wall_ms':round(starts[1]['ms']-starts[0]['ms'],1),
         'contact1_to_action2_wall_ms':round(starts[1]['ms']-hits[0]['ms'],1),
         'contact1_to_action2_sim_ticks':round((starts[1]['t']-hits[0]['t'])*60),
         'same_target_j1_j2_damage':[hits[0]['amount'],hits[1]['amount']],
         'raster_fillText':rows[-1]['ink']-rows[0]['ink'],'text_redraws':rows[-1]['repaint']-rows[0]['repaint'],
         'label_gpu_uploads':rows[-1]['upload']-rows[0]['upload'],'errors':d['errors']}
with serve(a.build) as url,sync_playwright() as pw:
 for rpt in range(a.repeats):
  b=pw.chromium.launch(headless=True,executable_path=a.chrome,args=['--use-angle=metal','--mute-audio']);ctx=b.new_context(viewport={'width':1280,'height':720})
  d=main(ctx.new_page(),ctx);(a.out/f'run{rpt}.json').write_text(json.dumps(d,separators=(',',':')));b.close()
  if a.readout:
   if a.expect_atlas:assert d['type']=='BitmapText',d
   print(d,flush=True);continue
  metrics=summary(d)
  if a.expect_atlas:assert metrics['raster_fillText']==metrics['text_redraws']==metrics['label_gpu_uploads']==0,metrics
  (a.out/f'run{rpt}.summary.json').write_text(json.dumps(metrics,indent=2))
  print(json.dumps(metrics),flush=True)
