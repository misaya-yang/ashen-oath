"""Repeated public awakenings and scene restarts. GC happens only between casts."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--chromium',required=True)
cli.add_argument('--out',type=Path,required=True)
cli.add_argument('--cycles',type=int,default=24)
cli.add_argument('--expect-build')
args=cli.parse_args()
args.out.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--enable-precise-memory-info'])
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.goto('http://localhost:8080/',wait_until='networkidle')
    build=page.locator('[data-running-build]').get_attribute('data-running-build')
    assert not args.expect_build or build==args.expect_build,build
    page.get_by_role('button',name='进入演武场',exact=False).click()
    page.locator('[data-practice-class=elementalist]').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Training'")
    cdp=page.context.new_cdp_session(page)
    cdp.send('Performance.enable')
    history=[]
    def collect():
        cdp.send('HeapProfiler.collectGarbage')
        stats={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']
               if m['name'] in ('JSHeapUsedSize','JSEventListeners','Nodes','Documents')}
        footprint=page.evaluate("""()=>{
            const g=window.__ASHEN__,t=g.textures(),s=g.scenes()[0],c=g.snapshot().combat;
            return {textures:t.gpuTextureCount,bytes:t.rgba8BaseLevelEquivalentBytes,scene:s.key,children:s.children,
                    eventTypes:s.listeners,events:g.events().length,shots:c.projectiles.length,fields:c.zones.length};
        }""")
        return {**stats,**footprint}
    for n in range(args.cycles):
        page.wait_for_timeout(225)
        start=collect()
        assert start['scene']=='Training'
        page.keyboard.press('Space',delay=22)
        page.wait_for_function("window.__ASHEN__.snapshot().combat.awakening?.age > 1.2",timeout=2900)
        page.wait_for_function("!window.__ASHEN__.snapshot().combat.awakening",timeout=1500)
        marks=page.evaluate("""()=>window.__ASHEN__.events().filter(e=>e.kind==='awakening').slice(-7).map(e=>e.phase)""")
        assert marks==['formation','volley','volley','volley','volley','finisher','dissolve'],marks
        history.append(start)
        if n%4==3:print(n+1,start,flush=True)
        trans=page.evaluate('window.__ASHEN__.performance().transitions')
        page.keyboard.press('KeyT')
        page.wait_for_function("n=>{const g=window.__ASHEN__,s=g.snapshot();return g.performance().transitions>n&&s.scene==='Training'&&s.combat?.time<.65}",arg=trans)
    page.wait_for_timeout(270)
    history.append(collect())
    (args.out/'reuse.json').write_text(json.dumps(dict(build=build,browser=browser.version,cycles=args.cycles,errors=errors,samples=history),indent=2))
    assert not errors,errors
    for key in ('textures','bytes','children','eventTypes','shots','fields'):
        assert len({x[key] for x in history})==1,(key,[x[key] for x in history])
    browser.close()
