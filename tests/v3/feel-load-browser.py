"""Wall-clock performance under real keyboard play. No save injection or virtual time."""
import argparse
from collections import Counter
import json
from pathlib import Path
from statistics import mean

from preset_keys import preset_keys
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium',required=True)
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--repeats',type=int,default=5)
parser.add_argument('--expect-build')
args = parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
# Read only browser counters. No screenshot, GC request or clock override during a sample.
INIT = """() => {
 const metrics={draw:0,gradient:0,readback:0,shadow:0};
 const hook=(type,name,key)=>{
   const proto=type.prototype;
   if(!Object.hasOwn(proto,name))return;
   const fn=proto[name];
   proto[name]=function(...args){metrics[key]++;return fn.apply(this,args)};
 };
 for(const type of [WebGLRenderingContext,WebGL2RenderingContext])
   for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])hook(type,name,'draw');
 for(const name of ['createLinearGradient','createRadialGradient','createConicGradient'])hook(CanvasRenderingContext2D,name,'gradient');
 hook(CanvasRenderingContext2D,'getImageData','readback');
 const proto=CanvasRenderingContext2D.prototype;
 const desc=Object.getOwnPropertyDescriptor(proto,'shadowBlur');
 if(desc?.set)Object.defineProperty(proto,'shadowBlur',{...desc,set(v){if(v>0)metrics.shadow++;desc.set.call(this,v)}});
 let samples=[],last=0,active=false;
 function frame(t){
   if(active){
     const c=window.__ASHEN__.snapshot().combat;
     if(last&&c)samples.push([t,t-last,metrics.draw,metrics.gradient,metrics.readback,metrics.shadow,
       c.enemies.filter(e=>e.dead).length,c.hitstop,c.player.x,c.player.pose,c.time,c.awakening?.age]);
     last=t;
   }
   metrics.draw=metrics.gradient=metrics.readback=metrics.shadow=0;
   requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
 window.wallSample={begin(){samples=[];last=0;active=true},finish(){active=false;return samples}};
}"""
STATE = """() => {
 const game=window.__ASHEN__,c=game.snapshot().combat,tex=game.textures();
 return {alive:c.enemies.filter(e=>!e.dead).length,complete:c.complete,x:c.player.x,time:c.time,
   resident:tex.rgba8BaseLevelEquivalentBytes,textureCount:tex.gpuTextureCount,scenes:game.scenes(),
   actorPages:tex.images.filter(i=>i.key.startsWith('actor:discipline:')).map(i=>i.key),
   perf:game.performance()};
}"""
def distribution(rows):
    if not rows:return {}
    ms=sorted(r[1] for r in rows)
    q=lambda v:round(ms[round((len(ms)-1)*v)],2)
    return dict(frames=len(rows),fps=round(1000/mean(ms),2),p95=q(.95),p99=q(.99),max=q(1),
                over20=sum(x>20 for x in ms),drawsMax=max(r[2] for r in rows),
                gradients=sum(r[3] for r in rows),readbacks=sum(r[4] for r in rows),
                shadowWrites=sum(r[5] for r in rows),hitstopSamples=sum(r[7]>0 for r in rows))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--enable-precise-memory-info'])
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.add_init_script('('+INIT+')()')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    page.on('console',lambda msg:errors.append(msg.text[:220]) if msg.type in ['error','warning'] else None)
    page.goto('http://localhost:8080/',wait_until='networkidle')
    build=page.locator('[data-running-build]').get_attribute('data-running-build')
    assert not args.expect_build or build==args.expect_build,build
    result=dict(build=build,browser=browser.version,renderer=page.evaluate('window.__ASHEN__.renderer()'),
                viewport=[1280,720],runs=[],errors=errors)
    cdp=page.context.new_cdp_session(page)
    cdp.send('Performance.enable')
    def collected():
        cdp.send('HeapProfiler.collectGarbage')
        return {i['name']:i['value'] for i in cdp.send('Performance.getMetrics')['metrics']
                if i['name'] in ('JSHeapUsedSize','Nodes','JSEventListeners')}
    def start():
        page.evaluate('window.wallSample.begin()')
    def finish(name):
        rows=page.evaluate('window.wallSample.finish()')
        (args.out/(name+'.json')).write_text(json.dumps(rows))
        return rows
    def move(key,ms):
        page.keyboard.down(key)
        page.wait_for_timeout(ms)
        page.keyboard.up(key)
    def run():
        page.locator('#newGame').click()
        page.locator('[data-class=guardian]').click()
        page.locator('[data-difficulty=explore]').click()
        page.locator('#beginJourney').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        page.wait_for_timeout(500)
        assert page.evaluate(STATE)['alive']==0
        start()
        for key in ['KeyD','KeyA']*2:move(key,1100)
        walk=finish('walk')
        result['emptyWalk']={**distribution(walk),'distance':sum(abs(r[8]-q[8]) for r,q in zip(walk,walk[1:]))}
        assert result['emptyWalk']['distance']>470
        page.keyboard.press('Tab')
        page.locator('#showDelves').click()
        page.locator('[data-mode=endless]').click()
        page.locator('#enterDelve').click()
        for i in range(args.repeats):
            if i:
                page.keyboard.press('Escape')
                page.get_by_role('button',name='结束远征 · 保留已获物品').click()
                page.wait_for_function("window.__ASHEN__.snapshot().scene==='Results'")
                page.locator('#retryDungeon').click()
            page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
            page.wait_for_timeout(470)
            physical=preset_keys(page)
            before=page.evaluate(STATE)
            assert before['alive']>=5,before
            first=page.evaluate('window.__ASHEN__.events().length')
            start()
            page.keyboard.down('KeyD')
            page.wait_for_function('window.__ASHEN__.snapshot().combat.player.x >= 595',timeout=5000)
            page.keyboard.up('KeyD')
            page.wait_for_function('()=>{let p=window.__ASHEN__.snapshot().combat.player;return p.stagger<=0&&!p.action}',timeout=2500)
            page.keyboard.press(physical.awakening,delay=26)
            page.wait_for_timeout(2010)
            for key in ['KeyI','KeyJ','KeyJ','KeyU','KeyO','KeyP','KeyJ',physical.dodge,'KeyJ']:
                page.keyboard.press(key,delay=23)
                page.wait_for_timeout(208)
            rows=finish('encounter-'+str(i))
            # Runs are short enough for the game's 512-event buffer. IDs are room-local.
            events=page.evaluate('window.__ASHEN__.events()')
            beats=[e for e in events if e.get('kind')=='awakening' and e.get('phase')=='formation']
            assert beats,(i,first,len(events))
            last=max(n for n,e in enumerate(events) if e.get('kind')=='awakening' and e.get('phase')=='formation')
            events=events[last:]
            kills=Counter(e['time'] for e in events if e['type']=='kill')
            peak=max(kills.values(),default=0)
            death=[r[0] for q,r in zip(rows,rows[1:]) if r[6]-q[6]>=3]
            around=[r for r in rows if any(-60<=r[0]-t<=350 for t in death)]
            entry=dict(start=before,play=distribution(rows),awakening=distribution([r for r in rows if r[11]!=None]),
                       simultaneousDeaths=peak,deathWindow=distribution(around),killsByTime=kills,
                       hits=sum(e['type']=='hit' for e in events),end=page.evaluate(STATE),collected=collected())
            result['runs'].append(entry)
            print(i,entry['play'],entry['awakening'],peak,entry['collected'],flush=True)
            assert entry['hits']>0 and entry['awakening'].get('frames',0)>70
            if entry['end']['complete'] and 'clearedWalk' not in result:
                page.wait_for_timeout(900)
                start()
                for key in ['KeyA','KeyD']*2:move(key,980)
                cleared=finish('cleared')
                assert page.evaluate(STATE)['alive']==0
                result['clearedWalk']={**distribution(cleared),'distance':sum(abs(r[8]-q[8]) for r,q in zip(cleared,cleared[1:]))}
        assert not errors,errors
        assert any(r['simultaneousDeaths']>=3 and r['deathWindow'] for r in result['runs']),result['runs']
    try:
        run()
    finally:
        (args.out/'metrics.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
        browser.close()
