"""A fresh-save Rootcourt expedition on an isolated Chrome profile, driven only by native menu and keyboard inputs."""
import argparse
import functools
import json
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

P = argparse.ArgumentParser(description=__doc__)
P.add_argument('--chromium', required=True)
P.add_argument('--build', required=True, type=Path)
P.add_argument('--output', required=True, type=Path)
P.add_argument('--guide', action='store_true', help='Visit optional Ivra before and after the expedition')
A = P.parse_args()
ROOT = Path(__file__).resolve().parents[2]
BUILD = A.build.resolve()
A.output.mkdir(parents=True, exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        rel = Path(super().translate_path(path)).relative_to(BUILD)
        return str((ROOT if rel.parts[:1]==('assets',) else BUILD)/rel)
    def log_message(self, *_):
        pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=BUILD))
server.handle_error = lambda *_: None
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=A.chromium, headless=True,
        args=['--use-angle=metal','--mute-audio'])
    page = browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(6500)
    errors, misses, held = [], [], set()
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.on('response', lambda r: misses.append(r.url) if r.status >= 400 else None)
    page.clock.install()
    page.goto(f'http://127.0.0.1:{server.server_port}',wait_until='networkidle')
    build_id=page.locator('[data-running-build]').get_attribute('data-running-build')
    page.locator('#newGame').click()
    page.locator('[data-class=swordsman]').click()
    page.locator('#beginJourney').click()
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
    page.clock.pause_at(page.evaluate('Date.now()')+140)
    def snap():
        return page.evaluate('window.__ASHEN__.snapshot()')
    def step(ms=65):
        page.clock.run_for(ms)
    def wait_state(predicate,label):
        for _ in range(180):
            v=snap()
            if predicate(v): return v
            step(65);time.sleep(.02)
        raise AssertionError((label,v.get('scene'),v.get('campaign',{}).get('route'),errors,misses))
    def keys(wanted):
        for k in sorted(held-wanted):page.keyboard.up(k)
        for k in sorted(wanted-held):page.keyboard.down(k)
        held.clear();held.update(wanted)
    def tap(k, ms=85):
        page.keyboard.press(k);step(ms)
    def go(x,y,scene,stop=None):
        for _ in range(380):
            s=snap()
            if s['scene']!=scene or stop and stop(s):break
            f=s.get('combat')
            if not f:step();continue
            p=f['player'];dx,dy=x-p['x'],y-p['y']
            wish=({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>9 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>9 else set())
            if not wish: break
            keys(wish);step(32)
        keys(set())
    def visit(npc,pos):
        go(pos['x'],pos['y'],'Town',lambda s:(s.get('interaction') or {}).get('id')==npc)
        assert (snap().get('interaction') or {}).get('id')==npc,(npc,snap().get('interaction'))
        tap('KeyE',100)
        assert snap()['panels'][-1]['subject']==npc,snap()['panels']
    guide_quotes=[]
    if A.guide:
        with (ROOT/'src/data/world-content.json').open() as f:
            s=json.load(f)
        pos=s['towns']['sanctuary']['peoplePositions']['ivra']
        visit('ivra',pos)
        guide_quotes.append(page.locator('[role=dialog] .spoken').first.inner_text())
        page.screenshot(path=A.output/'ivra-first.jpg',type='jpeg',quality=88)
        tap('Escape')
    visit('keeper',{'x':344,'y':438})
    page.locator('[data-accept=q1]').click()
    step();assert snap()['campaign']['quests']['q1']=='active'
    tap('Escape');tap('Tab',180)
    page.locator('[data-dungeon=rootcourt]').click()
    page.locator('#difficulty').select_option('standard')
    page.locator('#enterDungeon').click()
    wait_state(lambda v:v['scene']=='Dungeon' and v.get('combat') and v['campaign']['run']['room']=='path','first Dungeon scene')
    receipts=[]
    def fight(room,max_steps):
        seen,phases=set(),set()
        for i in range(max_steps):
            s=snap()
            if s['scene']=='Results':break
            f=s.get('combat')
            if not f:
                step(80);time.sleep(.015);continue
            p=f['player']
            assert not p['dead'],(room,i,p['hp'])
            if f['complete']:break
            es=[e for e in f['enemies'] if not e['dead'] and not e['statuses'].get('temporary')]
            if not es:keys(set());step();continue
            seen.update(e['uid'] for e in es)
            e=min(es,key=lambda e:abs(e['x']-p['x'])+1.3*abs(e['y']-p['y']))
            dx,dy=e['x']-p['x'],e['y']-p['y']
            cd=p.get('cooldowns') or {}
            if room=='chief':
                phases.add(e['phase'])
            danger=next((a for a in es if (a.get('action') or {}).get('phase')=='startup'
                and (a['action'].get('startup',0)-a['action'].get('elapsed',0))<.125
                and (abs(a['x']-p['x'])+1.4*abs(a['y']-p['y'])<210
                     or (room=='chief' and a['action'].get('kind') in ('charge','ring','slam')))),None)
            if danger and not cd.get('dodge') and not p['stagger']:
                keys({'KeyW' if p['y']>433 else 'KeyS'});page.keyboard.press('KeyL')
                step();continue
            keys(({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>75 or dx*p['dir']<0 else set())
                |({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>17 else set()))
            if p['hp'] < p['maxHp']*.56 and p['flasks'] and not cd.get('heal'):
                page.keyboard.press('KeyQ')
            elif abs(dy)<28 and abs(dx)<245 and p['dir']*dx>=0:
                if e['statuses'].get('bossCollapse',0)>.21 and abs(dx)<125:
                    page.keyboard.press('KeyJ')
                elif not p.get('action') and not cd.get('reed_wave') and abs(dx)>110:
                    page.keyboard.press('KeyP')
                elif not p.get('action') and not cd.get('cinder_slash') and abs(dx)<128:
                    page.keyboard.press('KeyU')
                elif abs(dx)<130:page.keyboard.press('KeyJ')
            step()
        keys(set());step(900 if room=='chief' else 120)
        s=snap()
        assert (s['scene']=='Results' and s['campaign']['result']['reason']=='victory') if room=='chief' else s['combat']['complete'], (room,s['scene'],s.get('combat',{}).get('time'))
        receipts.append({'room':room,'enemies':len(seen),'iterations':i+1,'boss_phases':sorted(phases),
                         'kills':s['campaign']['kills']})
        page.screenshot(path=A.output/f'{room}-clear.jpg',type='jpeg',quality=88)
    def through(room,door_y):
        s=snap(); go(s['combat']['width']-103,door_y,'Dungeon',lambda v:v['campaign']['run']['room']==room)
        if snap()['campaign']['run']['room']!=room:tap('KeyE',450)
        wait_state(lambda v:v['scene']=='Dungeon' and v.get('combat') and v['campaign']['run']['room']==room,room)
    fight('path',700)
    through('kiln',449)
    fight('kiln',900)
    through('chief',381)
    fight('chief',1500)
    page.locator('#returnTown').click()
    s=wait_state(lambda v:v['scene']=='Town' and v.get('combat'),'return Town')
    assert s['scene']=='Town' and s['campaign']['quests']['q1']=='ready',(s['scene'],s['campaign']['quests']['q1'])
    if A.guide:
        visit('ivra',pos)
        guide_quotes.append(page.locator('[role=dialog] .spoken').first.inner_text())
        assert guide_quotes[0]!=guide_quotes[1],guide_quotes
        page.screenshot(path=A.output/'ivra-return.jpg',type='jpeg',quality=88)
        tap('Escape')
    page.clock.resume()
    page.reload(wait_until='networkidle')
    page.locator('#continueGame').click()
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
    s=snap();assert s['campaign']['quests']['q1']=='ready'
    assert not errors and not misses,(errors,misses)
    receipt={'build':build_id,'all_native_input':True,'difficulty':'standard','rooms':receipts,
             'q1_after_reload':s['campaign']['quests']['q1'],'guide_lines':guide_quotes,'errors':errors,'missing':misses}
    (A.output/'result.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(receipt,ensure_ascii=False))
    browser.close()
server.shutdown()
