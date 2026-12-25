"""Observe real controls and boss wind-ups in isolated Chromium; do not mutate combat state.
Example: combat-hud-browser.py --before /tmp/old --after /tmp/new --output /tmp/hud --chromium /path/to/chrome
"""
import argparse
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('--chromium', required=True)
ap.add_argument('--before', type=Path)
source=ap.add_mutually_exclusive_group(required=True)
source.add_argument('--after', type=Path)
source.add_argument('--url', help='Existing loopback game origin; browser profiles remain isolated')
ap.add_argument('--output', type=Path, required=True)
args = ap.parse_args()
if args.url:
    from urllib.parse import urlsplit
    origin=urlsplit(args.url)
    if origin.scheme!='http' or origin.hostname not in ('127.0.0.1','localhost'):
        ap.error('--url must be a loopback HTTP origin')
root = Path(__file__).resolve().parents[2]
args.output.mkdir(parents=True, exist_ok=True)
fixture = (root / 'tests/v2/fixtures/first-rootcourt-chief-thorn.raw.json').read_text()


class AssetServer(ThreadingHTTPServer):
    request_queue_size = 64


class Files(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 12

    def __init__(self, *args, build, **kwargs):
        self.build = build.resolve()
        super().__init__(*args, directory=str(self.build), **kwargs)

    def translate_path(self, url):
        relative = Path(super().translate_path(url)).relative_to(self.build)
        return str((root if relative.parts[:1] == ('assets',) else self.build) / relative)

    def log_message(self, *_):
        pass


def serve(build):
    srv = AssetServer(('127.0.0.1', 0), functools.partial(Files, build=build))
    srv.handle_error = lambda *_: None
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def boot(browser, url, size, touch=False, boss=False):
    ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]},
                              has_touch=touch, reduced_motion='reduce')
    if boss:  # Restore an archived, ordinary room entry, isolated from the user's origin.
        ctx.add_init_script("localStorage.setItem('ashen_oath_v2'," + json.dumps(fixture) + ")")
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.clock.install()
    page.goto(url, wait_until='networkidle')
    page.locator('#continueGame, [data-practice-class]').first.wait_for(state='attached', timeout=15000)
    alert = page.locator('.fatal-message')
    assert not alert.count(), alert.inner_text()
    if boss:
        page.locator('#continueGame').click()
    else:
        page.get_by_role('button', name='进入演武场', exact=False).click()
        page.locator('[data-practice-class=swordsman]').click()
    scene = 'Dungeon' if boss else 'Training'
    page.wait_for_function("window.__ASHEN__?.snapshot().scene === '" + scene + "'")
    page.clock.pause_at(page.evaluate("Date.now()") + 150)
    return ctx, page, errors


def frame(page, name):
    page.screenshot(path=str(args.output / (name + '.jpg')), type='jpeg', quality=89)


def rects(page, selector):
    return page.locator(selector).evaluate_all("""es=>es.map(e=>{
      const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')||e.textContent.trim(),
        x:r.x,y:r.y,w:r.width,h:r.height}
    }).filter(r=>r.w&&r.h)""")


def overlap(a, b):
    x = min(a['x']+a['w'], b['x']+b['w']) - max(a['x'], b['x'])
    y = min(a['y']+a['h'], b['y']+b['h']) - max(a['y'], b['y'])
    return x > .5 and y > .5


def training(browser, url, side, size=(1280, 720), touch=False):
    ctx, page, errors = boot(browser, url, size, touch)
    page.clock.run_for(4800)
    slot = page.locator('[data-combat-slot="0"]:visible')
    assert slot.count() == 1
    assert slot.get_attribute('data-skill-state') is None
    before = slot.bounding_box()
    if touch:
        buttons = rects(page,'.touch-controls button')
        assert len(buttons)>=15, buttons
        for i,b in enumerate(buttons):
            assert b['x']>=-.5 and b['y']>=-.5 and b['x']+b['w']<=size[0]+.5 and b['y']+b['h']<=size[1]+.5, (size,b)
            assert b['w']>=43.9 and b['h']>=43.9, (size,b)
            assert not any(overlap(b,c) for c in buttons[:i]), (size,b,[c for c in buttons[:i] if overlap(b,c)])
        slot.tap()
    else:
        page.keyboard.press('KeyU')
    page.clock.run_for(220)
    assert slot.get_attribute('data-skill-state')=='cooldown'
    remaining = slot.get_attribute('aria-description')
    assert '冷却' in remaining and '秒' in remaining, remaining
    if side=='after':
        assert slot.locator('.slot-readout small').inner_text()=='秒'
        assert page.get_by_role('meter',name='生命',exact=True).count()==1
        assert page.get_by_role('meter',name='气力',exact=True).count()==1
    after = slot.bounding_box()
    assert before == after, (size,before,after)
    frame(page,side+('-touch-%dx%d'%size if touch else '-cast'))
    if not touch:
        page.clock.run_for(12500)
        assert slot.get_attribute('data-skill-state') is None
        # A keyboard user returning to the live HUD gets an unambiguous focus
        # location and can activate the same native button with Enter.
        slot.focus()
        assert slot.evaluate("e=>e===document.activeElement && e.matches(':focus-visible')")
        if side=='after':
            assert slot.evaluate("e=>parseFloat(getComputedStyle(e).outlineWidth)>=2")
        page.keyboard.press('Enter')
        page.clock.run_for(240)
        assert slot.get_attribute('data-skill-state')=='cooldown',(side,'keyboard activation')
    assert not errors, errors
    ctx.close()
    return {'viewport':size,'touch':touch,'slot':before,'visibleCooldown':remaining,'errors':errors}


def chief(browser,url,side,size=(1280,720),touch=False):
    ctx,page,errors=boot(browser,url,size,touch,boss=True)
    held=set()
    receipt=None
    for i in range(165):
        v=page.evaluate('window.__ASHEN__.snapshot().combat')
        p=v['player']; b=next(e for e in v['enemies'] if e['boss'])
        act=b['action'] or {}
        text=page.locator('.boss-hud small').text_content() or ''
        if act.get('phase')=='startup' and act.get('name') and act['name'] in text:
            if side=='after':
                cue=page.locator('.boss-callout')
                assert cue.is_visible() and page.locator('.boss-hud').get_attribute('data-boss-cue') in ('danger','windup')
                displayed=rects(page,'.boss-callout')[0]
                other=rects(page,'.hud .player-hud,.hud .location-hud,.touch-controls button')
                assert not any(overlap(displayed,r) for r in other),(size,displayed,[r for r in other if overlap(r,displayed)])
                for name in ('首领生命','首领架势'):
                    m=page.get_by_role('meter',name=name,exact=True)
                    assert 0<=float(m.get_attribute('aria-valuenow'))<=float(m.get_attribute('aria-valuemax'))
                if touch:
                    scale=page.locator('.ui-root').evaluate('e=>e.getBoundingClientRect().width/1280')
                    font=cue.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
                    assert scale*font>=10.5,(size,scale,font)
            frame(page,side+('-boss-touch-%dx%d'%size if touch else '-boss'))
            receipt={'viewport':size,'touch':touch,'action':act['id'],'phase':act['phase'],'time':v['time'],'text':text}
            break
        want=set()
        if abs(b['x']-p['x'])>110:want.add('KeyD' if b['x']>p['x'] else 'KeyA')
        if abs(b['y']-p['y'])>18:want.add('KeyS' if b['y']>p['y'] else 'KeyW')
        for key in held-want: page.keyboard.up(key)
        for key in want-held: page.keyboard.down(key)
        held=want
        page.clock.run_for(70)
    ctx.close()
    assert receipt and not errors,(size,receipt,errors)
    return receipt


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--use-angle=metal'])
    report={}
    for side,build in [('before',args.before),('after',args.after)]:
        if not build and (side!='after' or not args.url): continue
        srv=serve(build) if build else None
        url='http://127.0.0.1:'+str(srv.server_port) if srv else args.url
        try:
            entries=[training(browser,url,side),chief(browser,url,side)]
            if side=='after':
                for size in [(568,320),(320,568)]:
                    entries.extend([training(browser,url,side,size,True),chief(browser,url,side,size,True)])
            report[side]=entries
        finally:
            if srv: srv.shutdown();srv.server_close()
    browser.close()
    if 'before' in report:
        assert report['before'][1]['action']==report['after'][1]['action'],report
    (args.output/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps(report,ensure_ascii=False))
