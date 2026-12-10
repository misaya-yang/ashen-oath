"""Check body silhouettes on charge and actual enemy damage, with public keys only."""
import argparse,json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--chromium',required=True)
cli.add_argument('--output',type=Path,required=True)
cli.add_argument('--archive',type=Path)
cli.add_argument('--expect-build')
args=cli.parse_args()
origin='http://localhost:8080/'
jobs=['paladin','assassin','guardian','priest','elementalist','swordsman','mage']
def serve(route):
    path=urlparse(route.request.url).path.lstrip('/') or 'index.html'
    local=args.archive/path if path.startswith('assets/') else args.archive/'build'/path
    if local.is_file():route.fulfill(path=local)
    else:route.fulfill(status=404,body='Missing '+path)
def capture(browser,job):
    out=args.output/job
    out.mkdir(parents=True,exist_ok=True)
    p=browser.new_page(viewport={'width':1280,'height':720})
    if args.archive:p.route(origin+'**',serve)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.on('response',lambda r:errors.append([r.url,r.status]) if r.status>=400 else None)
    p.clock.install()
    p.goto(origin,wait_until='networkidle')
    build=p.locator('[data-running-build]').get_attribute('data-running-build')
    p.get_by_role('button',name='进入演武场',exact=False).click()
    p.locator(f'[data-practice-class="{job}"]').click()
    p.wait_for_function("window.__ASHEN__.snapshot().scene==='Training'")
    assert not args.expect_build or build==args.expect_build,build
    p.clock.pause_at(p.evaluate('Date.now()')+150)
    seen={}
    def sample():
        return p.evaluate("""() => {
         const g=window.__ASHEN__,c=g.snapshot().combat,p=c.player,art=g.art().find(s=>s.uid==='player').sprite;
         return {time:c.time,pose:p.pose,move:p.action?.id,phase:p.action?.phase,hp:p.hp,stagger:p.stagger,
           amount:p.charge,x:p.x,y:p.y,z:p.z,texture:art.texture,frame:art.frame,scale:[art.scaleX,art.scaleY],
           screen:[art.x,art.y],sx:art.originX,sy:art.originY};
        }""")
    def shot(key,r):
        if key in seen:return
        seen[key]=r
        p.screenshot(path=out/(key+'.jpg'),type='jpeg',quality=96)
    shot('idle',sample())
    p.keyboard.down('KeyJ')
    for i in range(115):
        p.clock.run_for(17)
        r=sample()
        if r['pose']=='charge':
            shot('draw',r)
            if (r.get('amount') or 0)>=1:
                shot('charge',r)
                break
    p.keyboard.up('KeyJ')
    for i in range(58):
        p.clock.run_for(17)
        r=sample()
        if r.get('phase')=='active' and r['pose']!='charge':
            shot('release',r)
        if 'release' in seen and r.get('phase')=='recovery':
            shot('settle',r)
            break
    p.keyboard.press('KeyT')
    p.clock.run_for(150)
    p.keyboard.down('KeyD')
    p.clock.run_for(910)
    p.keyboard.up('KeyD')
    initial=sample()['hp']
    for i in range(300):
        p.clock.run_for(17)
        r=sample()
        if r['stagger']>0 and r['hp']<initial:
            shot('hit',r)
            p.clock.run_for(116)
            shot('hurt',sample())
            break
    (out/'receipt.json').write_text(json.dumps(dict(job=job,build=build,states=seen,errors=errors),indent=2))
    print(job,build,[(k,v['pose'],v.get('move')) for k,v in seen.items()],flush=True)
    assert not errors,errors
    assert {'idle','draw','charge','release','settle','hit','hurt'}<=set(seen),(job,seen)
    if not args.archive and job in jobs[:4]:
        assert seen['release']['move']==job+'_charged',seen['release']
    p.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
    for job in jobs:capture(browser,job)
    browser.close()
