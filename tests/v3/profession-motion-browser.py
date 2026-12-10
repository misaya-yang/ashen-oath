"""Record the actual 40 casts plus five J chains. No game-state injection."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium', required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--archive', type=Path, help='Optional frozen build/ + assets/ from a pre-change checkout')
parser.add_argument('--job', action='append')
parser.add_argument('--check-art', action='store_true')
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
origin = 'http://localhost:8080/'
commands = ('WW', 'DD', 'SD', 'SS', 'AA', 'DS', 'AW', 'WS')
jobs = {'paladin':6, 'assassin':5, 'guardian':4, 'priest':4, 'elementalist':4}
frame = """() => {
 const game=window.__ASHEN__, c=game.snapshot().combat, p=c.player, a=p.action;
 const v=game.art().find(t=>t.uid==='player'),g=v.geometry,s=v.sprite;
 return {t:c.time,pose:p.pose,move:a?.id,phase:a?.phase,elapsed:a?.elapsed,hp:p.hp,shield:p.statuses.shieldAway,
         x:p.x,y:p.y,z:p.z,frame:s.frame,tex:s.texture,scale:[s.scaleX,s.scaleY],
         feet:[s.x,s.y],hand:g.hand,tip:g.tip,emit:g.emit};
}"""

def serve(route):
    path=urlparse(route.request.url).path.lstrip('/') or 'index.html'
    target=args.archive/path if path.startswith('assets/') else args.archive/'build'/path
    if target.is_file():
        route.fulfill(path=target)
    else:
        route.fulfill(status=404,body='Missing '+path)

def motion(browser,job):
    page=browser.new_page(viewport={'width':1280,'height':720})
    if args.archive:
        page.route(origin+'**',serve)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    page.clock.install()
    page.goto(origin,wait_until='networkidle')
    build=page.locator('[data-running-build]').get_attribute('data-running-build')
    page.get_by_role('button',name='进入演武场',exact=False).click()
    page.locator(f'[data-practice-class="{job}"]').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Training'")
    page.clock.pause_at(page.evaluate('Date.now()')+100)
    root=args.output/job
    root.mkdir(parents=True,exist_ok=True)
    report={'build':build,'job':job,'errors':errors,'casts':{},'chain':[]}

    def shot(name):
        page.screenshot(path=root/(name+'.jpg'),type='jpeg',quality=94)
    def reset():
        page.keyboard.press('KeyT')
        page.clock.run_for(110)
        assert page.evaluate(frame)['t']<.4

    shot('idle')
    for index,combo in enumerate(commands):
        reset()
        for key in combo+'J':
            page.keyboard.down('Key'+key)
            page.clock.run_for(16)
            page.keyboard.up('Key'+key)
            page.clock.run_for(16)
        samples=[]
        taken=set()
        for i in range(105 if index==7 else 51):
            sample=page.evaluate(frame)
            if not sample.get('move') and samples:
                break
            if sample.get('move'):
                assert sample['move'].startswith(job+'_') and '_normal_' not in sample['move'],(job,combo,sample)
                samples.append(sample)
                phase=sample['phase']
                if phase not in taken:
                    shot(str(index+1)+'-'+phase)
                    taken.add(phase)
                if index==7 and i in (37,57,78):
                    shot('awake-'+str(i))
            page.clock.run_for(16)
        assert 'active' in taken,(job,combo,samples)
        report['casts'][combo]=samples
        print(job,combo,samples[0]['move'],sorted({str(s['frame']) for s in samples}),flush=True)
    assert len({values[0]['move'] for values in report['casts'].values()})==8
    reset()
    seen=set()
    for i in range(175):
        if i%8==0:
            page.keyboard.press('KeyJ')
        page.clock.run_for(16)
        sample=page.evaluate(frame)
        if sample.get('phase')=='active' and '_normal_' in sample.get('move','') and sample['move'] not in seen:
            seen.add(sample['move'])
            report['chain'].append(sample)
            shot('j'+sample['move'].rsplit('_',1)[1])
        if len(seen)==jobs[job]:
            break
    (root/'motion.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    assert len(seen)==jobs[job],(job,seen)
    assert not errors,errors
    if args.check_art:
        releases=[next(s for s in values if s['phase']=='active') for values in report['casts'].values()]
        assert len({(s['tex'],s['frame']) for s in releases})==8,(job,releases)
        assert len({(s['tex'],s['frame']) for s in report['chain']})==jobs[job]
    page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--use-angle=metal'])
    for job in args.job or jobs:
        motion(browser,job)
    browser.close()
