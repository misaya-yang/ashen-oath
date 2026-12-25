"""Paired fresh campaign, normal keyboard, isolated Chrome profiles and loopback servers."""
import argparse, contextlib, functools, json, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

P=argparse.ArgumentParser(description=__doc__)
for k in ('before','after','out'): P.add_argument('--'+k,type=Path,required=True)
P.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=P.parse_args(); a.out.mkdir(parents=True,exist_ok=True)
root=Path(__file__).resolve().parents[2]
move='aux_wandering_edges'

@contextlib.contextmanager
def serve(build):
    build=build.resolve()
    class Static(SimpleHTTPRequestHandler):
        def translate_path(self,path):
            rel=Path(super().translate_path(path)).relative_to(build)
            return str((root if rel.parts[:1]==('assets',) else build)/rel)
        def log_message(self,*_): pass
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=build)) as s:
        threading.Thread(target=s.serve_forever,daemon=True).start()
        try: yield f'http://127.0.0.1:{s.server_port}/'
        finally: s.shutdown()

def play(browser,url,spot):
    with browser.new_context(viewport={'width':1280,'height':720}) as c:
        p=c.new_page(); errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        p.clock.install();p.goto(url,wait_until='networkidle');p.set_default_timeout(9000)
        build=p.locator('[data-running-build]').get_attribute('data-running-build')
        p.locator('#newGame').click();p.locator('[data-class=swordsman]').click();p.locator('#beginJourney').click()
        p.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!!window.__ASHEN__.snapshot().combat")
        p.clock.pause_at(p.evaluate('Date.now()')+110); step=p.clock.run_for
        p.keyboard.press('KeyE');step(130);p.locator('[data-accept=q1]').click();step(85)
        p.keyboard.press('Escape');step(140);p.keyboard.press('Tab');step(210)
        p.locator('[data-dungeon=rootcourt]').click();p.locator('#difficulty').select_option('standard')
        p.locator('#enterDungeon').click()
        def snap():return p.evaluate('window.__ASHEN__.snapshot()')
        for _ in range(130):
            step(45); state=snap()
            if state['scene']=='Dungeon' and state.get('combat') and state['campaign']['run']['room']=='path':break
            time.sleep(.01)
        assert state['scene']=='Dungeon'
        if spot=='far':
            # Back away during the pack's talk-in, then face the same wave,
            # outside steel reach but well inside the old homing range.
            p.keyboard.down('KeyA');step(265);p.keyboard.up('KeyA')
            p.keyboard.down('KeyD');step(17);p.keyboard.up('KeyD')
            game=snap()['combat']; q=game['player']
            nearest=min(abs(e['x']-q['x']) for e in game['enemies'] if not e['dead'])
            assert nearest>190,(nearest,q['x'],game['time'])
        else:step(590)
        if spot=='near':
            held=set()
            for _ in range(65):
                game=snap()['combat']; q=game['player']
                e=min((e for e in game['enemies'] if not e['dead']),key=lambda e:abs(e['x']-q['x'])+2*abs(e['y']-q['y']))
                dx=e['x']-q['x'];dy=e['y']-q['y']
                if 35<dx<=83 and abs(dy)<21:break
                desired=({'KeyD'} if dx>70 else set())|({'KeyW' if dy<0 else 'KeyS'} if abs(dy)>=15 else set())
                for k in held-desired:p.keyboard.up(k)
                for k in desired-held:p.keyboard.down(k)
                held=desired;step(34)
            for k in held:p.keyboard.up(k)
            assert 35<dx<=83 and abs(dy)<21,(dx,dy)
        p.keyboard.press('Digit3');step(40)
        if spot=='far':p.keyboard.down('KeyA')
        step(186)
        if spot=='near':
            p.screenshot(path=a.out/'close-frame.jpg',type='jpeg',quality=85)
            p.keyboard.press('KeyJ');step(68);p.keyboard.press('KeyJ')
        step(360)
        if spot=='far':p.keyboard.up('KeyA')
        step(280)
        events=p.evaluate('window.__ASHEN__.events().filter(e=>e.actorId==="player")')
        assert not errors,errors
        events=[{k:e[k] for k in ('time','moveId','type','phase','targetId','amount','data') if k in e} for e in events
                if e.get('moveId')==move or str(e.get('moveId')).startswith('ground_')]
        attacks=[e for e in events if e.get('moveId')==move and e['type']=='hit' and not e.get('data',{}).get('blocked')]
        shots=[e for e in events if e.get('moveId')==move and e['type']=='projectile' and e.get('phase')=='release']
        assert any(e.get('moveId')==move and e.get('phase')=='start' for e in events),events
        return {'build':build,'spot':spot,'projectileReleases':len(shots),'skillDamage':sum(e.get('amount',0) for e in attacks),'contacts':len(attacks),'events':events}

with sync_playwright() as pw, pw.chromium.launch(executable_path=a.chrome,args=['--use-angle=metal','--mute-audio']) as b:
    with serve(a.before) as url: old=play(b,url,'far')
    with serve(a.after) as url:
        far=play(b,url,'far'); near=play(b,url,'near')
data={'baseline':old,'retreat':far,'close':near}
(a.out/'replay.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print({k:{x:r[x] for x in ('skillDamage','projectileReleases','contacts')} for k,r in data.items()})
assert old['projectileReleases']==3 and old['skillDamage']>0,old
assert far['projectileReleases']==0 and far['skillDamage']==0,far
assert near['projectileReleases']==0 and near['skillDamage']>0,near
assert any(e.get('phase')=='start' and e.get('moveId')=='ground_1' for e in near['events']),near
