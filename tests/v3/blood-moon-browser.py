"""Public-input blood moon browser probe with no state writes."""
import argparse, functools, json, math, statistics, threading
from pathlib import Path
from base64 import b64decode
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

parser=argparse.ArgumentParser()
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--url',default='http://localhost:8080/')
parser.add_argument('--build',type=Path)
parser.add_argument('--chromium',required=True)
parser.add_argument('--record',action='store_true')
parser.add_argument('--legacy-comparison',action='store_true')
parser.add_argument('--repeats',type=int,default=1)
parser.add_argument('--cast',choices=['key','hotbar'],default='key')
parser.add_argument('--expect-build')
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
root=Path.cwd()
if args.build:
    class AssetsHandler(SimpleHTTPRequestHandler):
        def translate_path(self,path):
            loc=Path(super().translate_path(path))
            rel=loc.relative_to(args.build.resolve())
            return str(root/rel) if rel.parts[:1]==('assets',) else str(loc)
        def log_message(self,*_):
            pass
    server=ThreadingHTTPServer(('localhost',0),functools.partial(AssetsHandler,directory=str(args.build.resolve())))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    args.url=f'http://localhost:{server.server_port}/'
INIT="""(() => {
 let prev=0,times=[],tasks=[];
 function frame(t){
   if(prev&&times.length<36000)times.push([t,t-prev]);
   prev=t;
   requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
 try{new PerformanceObserver(list=>{for(const x of list.getEntries())tasks.push({start:x.startTime,duration:x.duration})}).observe({type:'longtask'});}catch{}
 window.__moonSamples={times,tasks};
})();"""
READ="""() => {
 const f=window.__ASHEN__.snapshot(), c=f.combat;
 return {p:c.player,t:c.time,combo:c.combo,moon:c.bloodMoon||null,es:c.enemies,objectCount:c.objects,fps:window.__ASHEN__.performance()};
}"""
def submetrics(cdp):
    return {p['name']:p['value'] for p in cdp.send('Performance.getMetrics')['metrics']}
def summary(points):
    deltas=sorted(t[1] for t in points)
    if not deltas:return {}
    m=statistics.mean(deltas)
    def p(level):return deltas[min(len(deltas)-1, math.ceil(level*len(deltas))-1)]
    return {'frames':len(deltas),'fps':round(1000/m,2),'p50':p(.5),'p95':p(.95),'p99':p(.99),'max':deltas[-1],
            'over20ms':sum(x>20 for x in deltas),'over34ms':sum(x>34 for x in deltas),
            'slowest':sorted(points,key=lambda x:-x[1])[:5]}

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--use-angle=metal','--autoplay-policy=no-user-gesture-required','--enable-precise-memory-info'])
    c=b.new_context(viewport={'width':1280,'height':720})
    c.add_init_script(INIT)
    p=c.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
    p.goto(args.url,wait_until='networkidle')
    entry=p.evaluate("document.querySelector('script[type=module]')?.src")
    if args.expect_build and (not entry or not entry.endswith('/app/'+args.expect_build)):
        raise RuntimeError(f"Expected {args.expect_build}, fetched {entry}")
    p.get_by_role('button',name='进入演武场',exact=False).click()
    p.locator('[data-practice-class="mage"]').click()
    p.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training'")
    p.keyboard.press('Escape')
    p.get_by_role('button',name='装配连段练习').click()
    p.wait_for_function("window.__ASHEN__.snapshot().combat?.enemies?.[0]?.uid==='drill-center'")
    p.wait_for_timeout(1000)
    cdp=c.new_cdp_session(p)
    cdp.send('Performance.enable')
    cdp.send('HeapProfiler.enable')
    cdp.send('HeapProfiler.collectGarbage')
    states=[]
    held=set()
    def keys(want):
        for key in held-want:p.keyboard.up(key)
        for key in want-held:p.keyboard.down(key)
        held.clear()
        held.update(want)
    def fight(out):
        telemetry={}
        states.clear()
        biggest=0
        gameplay_start=p.evaluate('window.__moonSamples.times.length=0; window.__moonSamples.tasks.length=0; performance.now()')
        before=submetrics(cdp)
        scene_before=p.evaluate('window.__ASHEN__.scenes()')
        for i in range(220):
            s=p.evaluate(READ)
            actor=s['p']
            alive=[x for x in s['es'] if not x['dead']]
            biggest=max(biggest,s['combo'])
            states.append({'tick':i,'time':s['t'],'combo':s['combo'],'moon':s['moon'],
                'x':actor['x'],'y':actor['y'],'action':actor['action']['id'] if actor['action'] else None,
                'alive':[{k:x[k] for k in ('uid','x','y','hp')} for x in alive],
                'objects':s['fps']['objects'],'entities':s['objectCount']})
            if s['moon'] or args.legacy_comparison and s['combo']>=35 or not alive:break
            target=min(alive,key=lambda x:abs(x['x']-actor['x'])+1.2*abs(x['y']-actor['y']))
            dx=target['x']-actor['x'];dy=target['y']-actor['y']
            want=set()
            if abs(dx)>300 or dx*actor['dir']<0:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dx)<60 and dx*actor['dir']>=0:want.add('KeyA' if dx>0 else 'KeyD')
            if abs(dy)>9:want.add('KeyS' if dy>0 else 'KeyW')
            keys(want)
            if abs(dy)<40 and abs(dx)<390:
                slot='KeyO' if i%12==9 and not actor['cooldowns'].get('spark_chain') else 'KeyJ'
                p.keyboard.press(slot,delay=27)
            p.wait_for_timeout(56)
        keys(set())
        surge=p.evaluate(READ)
        moon_before=submetrics(cdp)
        if surge['moon'] and surge['moon']['finisherReady'] or args.legacy_comparison and biggest>=35:
            frames=[]
            if args.record:
                p.screenshot(path=str(out/'pre-strike.jpg'),type='jpeg',quality=88)
                cdp.send('Page.enable')
                def captured(event):
                    frames.append((event['metadata'].get('timestamp'),b64decode(event['data'])))
                    cdp.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
                cdp.on('Page.screencastFrame',captured)
                cdp.send('Page.startScreencast',{'format':'jpeg','quality':87,'maxWidth':1280,'maxHeight':720,'everyNthFrame':1})
                p.wait_for_timeout(110)
            begin=p.evaluate('performance.now()')
            if args.cast=='hotbar' and not args.legacy_comparison:
                p.get_by_role('button',name='苍穹断灭',exact=False).click(timeout=2000)
            else:
                p.keyboard.press('Space',delay=16)
            condition = "window.__ASHEN__.snapshot().combat.awakening?.age>=1.2" if args.legacy_comparison else (
                "window.__ASHEN__.snapshot().combat.bloodMoon?.finisherReady===false"
            )
            try:
                p.wait_for_function(condition,timeout=3000)
            except PlaywrightTimeout:
                telemetry['failure']='Awakening input did not trigger the expected cast'
                telemetry['stateAfterInput']=p.evaluate(READ)
            else:
                telemetry['castReceiptEpoch']=p.evaluate('(performance.timeOrigin+performance.now())/1000')
                if args.record:p.screenshot(path=str(out/'finisher.jpg'),type='jpeg',quality=88)
                p.wait_for_timeout(1500)
                end=p.evaluate('performance.now()')
                telemetry['finisherWallWindow']=[begin,end]
            if args.record:
                cdp.send('Page.stopScreencast')
                cdp.remove_listener('Page.screencastFrame',captured)
                frame_dir=out/'frames'
                frame_dir.mkdir(exist_ok=True)
                telemetry['screencastFrames']=[]
                for i,(when,raw) in enumerate(frames):
                    path=frame_dir/f'{i:04d}.jpg'
                    path.write_bytes(raw)
                    telemetry['screencastFrames'].append([when,str(path)])
        else:
            telemetry['failure']='No active finisher after public input'
        done=p.evaluate('performance.now()')
        after=submetrics(cdp)
        raf=p.evaluate('window.__moonSamples')
        tags=p.evaluate("window.__ASHEN__.events().filter(e=>e.kind==='blood-moon'||e.moveId==='blood_moon_finisher')")
        telemetry.update({'browser':b.version,'url':args.url,'build':entry,'gameplay':summary([t for t in raf['times'] if gameplay_start<=t[0]<=done]),
             'longTasks':[t for t in raf['tasks'] if gameplay_start<=t['start']<=done],
             'heapAndNodes':[{k:s.get(k) for k in ('JSHeapUsedSize','JSHeapTotalSize','Nodes','JSEventListeners')} for s in (before,moon_before,after)],
             'errors':errors,'peakCombo':biggest,'surgeState':surge,'renderer':p.evaluate('window.__ASHEN__.renderer()'),
             'sceneObjectsBeforeAfter':[scene_before,p.evaluate('window.__ASHEN__.scenes()')],'events':tags,'states':states})
        if 'finisherWallWindow' in telemetry:
            begin,end=telemetry['finisherWallWindow']
            telemetry['finisher']=summary([t for t in raf['times'] if begin<=t[0]<=end])
        cdp.send('HeapProfiler.collectGarbage')
        telemetry['collectedAfter']={k:v for k,v in submetrics(cdp).items() if k in ('JSHeapUsedSize','Nodes','JSEventListeners')}
        p.screenshot(path=str(out/'final.jpg'),type='jpeg',quality=88)
        return telemetry
    try:
        for rep in range(args.repeats):
            out=args.out if args.repeats==1 else args.out/str(rep+1)
            out.mkdir(parents=True,exist_ok=True)
            if rep:
                p.keyboard.press('KeyT')
                p.wait_for_function('window.__ASHEN__.snapshot().combat?.time < 1')
                p.wait_for_timeout(600)
                cdp.send('HeapProfiler.collectGarbage')
            telemetry=fight(out)
            (out/'result.json').write_text(json.dumps(telemetry,indent=2,ensure_ascii=False))
            assert not telemetry.get('failure') and not errors and telemetry['peakCombo']>=35,telemetry.get('failure') or errors
            assert telemetry['finisher']['frames']>0
            if not args.legacy_comparison:
                assert any(e.get('phase')=='finisher' and e.get('kind')=='blood-moon' for e in telemetry['events'])
            print({k:telemetry.get(k) for k in ('failure','peakCombo','gameplay','finisher','errors','collectedAfter')},flush=True)
    finally:
        keys(set())
        c.close()
        b.close()
        if args.build:server.shutdown()
