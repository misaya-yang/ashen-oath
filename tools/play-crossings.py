"""Drive complete dungeon routes in a staged build, using only the keyboard and visible controls.
Generate fresh door-one profiles using tools/crossing-starts.mjs. Each trial is a new context.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
import threading
import time
from playwright.sync_api import sync_playwright


class ReplayServer(ThreadingHTTPServer):
    # A cold Phaser start can issue a burst from each independent Chromium.
    request_queue_size = 128


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Diagnostic snapshots are read-only. The tested build advances at normal speed.
READ = """() => {
 const s=window.__ASHEN__.snapshot(), c=s.campaign, r=c?.run, f=s.combat, a=f?.player;
 if (!r || !a || c.route!=='dungeon' || s.paused || s.scene!=='Dungeon')
   return {mode:c?.route, scene:s.scene, paused:s.paused};
 return {mode:c.route,room:r.room,time:f.time,events:r.events,escort:r.escortX,job:c.profession??c.classId,
   player:[a.x,a.y,a.dir,a.hp,a.maxHp,a.flasks,a.z], move:a.action?.id, cd:a.cooldowns, opening:f.encounter?.nextIn,
   enemies:f.enemies.filter(e=>!e.dead&&!e.statuses.anchor).map(e=>[e.x,e.y,e.hp,e.phase,e.action?.phase,
     e.action?.startup-e.action?.elapsed,e.action?.parryable,e.forgeOrder,e.boss,e.action?.id,e.poise]),
   zones:f.zones.filter(z=>z.kind.startsWith('ritual')).map(z=>[z.x,z.y,z.radius,z.kind,z.delay,z.safe,z.sourceMove]),
   soul:f.forgeSoul,
   bar:Object.fromEntries(Array.from(document.querySelectorAll('[data-combat-skill]'),b=>[b.dataset.combatSlot,b.dataset.combatSkill]))};
}"""
KEYS = 'UIOPG1234Y'


def travel(x, y, tolerance=14):
    return (('D' if x > 0 else 'A') if abs(x) > tolerance else '') + (
            ('S' if y > 0 else 'W') if abs(y) > 15 else '')


def attack(f, slug, step, assault):
    x, y, facing, hp, maximum, flasks, z = f['player']
    cd, enemies = f['cd'], f['enemies']

    def rank(foe):
        return abs(foe[0]-x) + 1.6*abs(foe[1]-y) + {'first':-750, 'last':700}.get(foe[7], 0)

    e = min(enemies, key=rank)
    dx, dy = e[0]-x, e[1]-y
    ranged = f['job'] in ('mage', 'elementalist')
    reach = 200 if ranged else 76
    walk = travel(dx, dy, 10 if facing*dx < 0 else reach)
    if f['zones'] and not assault:
        safe = next((v for v in f['zones'] if v[5]), None)
        if safe and slug in ('comb', 'whiteout', 'keel'):
            return travel(safe[0]-x, safe[1]-y), None
        if slug == 'pendulum' and z < 2 and any(0 < v[4] < .43 for v in f['zones']):
            return '', 'Space'
        if slug in ('sluice', 'masque') and min(v[4] for v in f['zones']) < .65:
            return 'D' if x < 745 else 'A', 'ShiftLeft' if not cd.get('dodge') else None
    if hp < maximum*.52 and flasks and step % 4 == 1:
        return walk, 'Q'
    danger = next((v for v in enemies if v[4]=='startup' and -.01 < v[5] < .24
                   and abs(v[0]-x) < 340 and abs(v[1]-y) < 80), None)
    if danger and not assault:
        if danger[6]:
            return walk, 'K'
        if not cd.get('dodge'):
            return ('W' if y > 448 else 'S'), 'ShiftLeft'
    if e[8] and e[10] <= 0 and abs(dx) < 160 and abs(dy) < 60:
        return walk, 'E'
    if abs(dx) > reach+111 or abs(dy) > 64:
        return walk, None
    if not f.get('move') and step % 3:
        for i in (4,0,1,2,3,5,6,7,8,9):
            name = f['bar'].get(str(i))
            if name and not cd.get(name):
                return walk, KEYS[i]
    return walk, 'J'


def advance(f, room, branch):
    x, y = f['player'][:2]
    obj = next((o for o in room.get('objects', []) if not o.get('optional') and not f['events'].get(o['id'])), None)
    if obj:
        dest = obj['x'], obj['y']
    elif room.get('escort') and not f['events'].get('escorted'):
        escort = room['escort']
        return travel((f.get('escort') or escort['start'])+103-x, escort['y']-y), None
    elif room['exits']:
        dest = room['width']-103, (519 if branch=='risk' else 381) if len(room['exits'])==2 else 449
    else:
        return '', None
    dx, dy = dest[0]-x, dest[1]-y
    return travel(dx, dy), 'E' if abs(dx) < 47 and abs(dy) < 27 else None


def cold_hud(browser, url, profile, folder):
    """Sample the first visible controls, including painted backgrounds under seals."""
    data = json.loads(profile.read_text())
    job = data['job']
    folder.mkdir()
    for phone in (False, True):
        size = dict(width=390, height=844) if phone else dict(width=1280, height=720)
        name = 'touch' if phone else 'desktop'
        with browser.new_context(viewport=size, has_touch=phone) as ctx:
            ctx.add_init_script("localStorage.setItem('ashen_oath_v2',"+json.dumps(json.dumps(data['saved']))+")")
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda e: errors.append(e.text) if e.type=='error' else None)
            page.on('response', lambda r: errors.append([r.status,r.url]) if r.status>=400 else None)
            client = ctx.new_cdp_session(page)
            client.send('Network.enable')
            client.send('Network.setCacheDisabled', {'cacheDisabled': True})
            client.send('Network.emulateNetworkConditions', dict(
                offline=False, latency=115, downloadThroughput=4200000, uploadThroughput=1500000))
            page.add_init_script("""(() => {
              const read = selector => Array.from(document.querySelectorAll(selector))
                .filter(i=>i.getBoundingClientRect().width>0);
              const missing = imgs => imgs.filter(i=>!i.complete||!i.naturalWidth).length;
              const sample = window.artTiming = {frames:0, missing:0};
              window.addEventListener('click', e=>{
                if(e.target.closest('#continueGame'))sample.click=performance.now();
              },true);
              function measure(){
                if (!sample.roster){
                  const row=read('.hall-row img');
                  if(row.length) sample.roster={count:row.length, missing:missing(row),ms:Math.round(performance.now())};
                }
                const a=read('.level-medallion img,.portrait-pair img,.flask-slot img,.hot-slot img');
                if(a.length>2){
                  if(!sample.frames) {
                    sample.first={count:a.length, missing:missing(a)};
                    sample.hudMs=Math.round(performance.now());
                  }
                  if(!sample.sceneMs && window.__ASHEN__?.snapshot().scene==='Dungeon' &&
                     document.querySelector('#phaser-game canvas') && !document.querySelector('[data-scene-transfer]')){
                    sample.sceneMs=Math.round(performance.now()-sample.click);
                  }
                  sample.missing=Math.max(sample.missing,missing(a));
                  sample.frames++;
                }
                if(sample.frames<15) requestAnimationFrame(measure);
              }
              requestAnimationFrame(measure);
            })()""")
            page.goto(url, wait_until='domcontentloaded')
            page.locator('#continueGame').click()
            page.wait_for_function("()=>window.artTiming.frames>=15 && window.artTiming.sceneMs>0")
            page.screenshot(path=folder/(name+'.jpg'), quality=90)
            sample = page.evaluate("""async () => {
              const a=Array.from(document.querySelectorAll('.hot-slot img'));
              const sources=a.map(i=>i.style.backgroundImage).filter(s=>s.startsWith('url('));
              await Promise.all(sources.map(s=>{
                const img=new Image();img.src=s.slice(5,-2);return img.decode();
              }));
              const delivered=performance.getEntriesByType('resource').filter(r=>r.name.startsWith('http'));
              return {...window.artTiming, backgrounds:sources.length,
                sheets:delivered.filter(r=>r.name.endsWith('.bin')).map(r=>r.name.split('/').pop()),
                packs:delivered
                .map(r=>r.name.split('/').pop()).filter(n=>/^(swordsman|mage|assassin|guardian|priest|elementalist|paladin)-.+[.]js$/.test(n))};
            }""")
            print(job, name, sample, flush=True)
            (folder/(name+'.json')).write_text(json.dumps(dict(sample,errors=errors),indent=2))
            assert not errors,errors
            assert sample['roster']['count']==7 and not sample['roster']['missing'], sample
            assert sample['first']['count']==(7 if phone else 13) and not sample['missing'], sample
            assert len(sample['packs'])==1 and sample['packs'][0].startswith(job+'-'),sample
            assert sample['sheets'] and len(set(sample['sheets']))==len(sample['sheets']),sample


def play(browser, url, profile, folder, assault):
    data = json.loads(profile.read_text())
    job, slug, branch = data['job'], data['slug'], data['branch']
    rooms = {r['key']:r for r in data['rooms']}
    saved = data['saved']
    run = saved['run']
    assert run['room']==next(iter(rooms)) and not run['slain'] and not run['checkpoint']
    assert saved['settings']['effects']
    folder.mkdir()
    record = dict(hero=job, area=slug, branch=branch, difficulty=data['difficulty'],assault=assault,
                  heat=run.get('vowHeat',0),rooms=[], shots=[], errors=[])
    moves, frames, attacks, held, trials = set(), set(), set(), set(), set()
    with browser.new_context(viewport=dict(width=1280, height=720)) as ctx:
        ctx.add_init_script("localStorage.setItem('ashen_oath_v2',"+json.dumps(json.dumps(saved))+")")
        page = ctx.new_page()
        page.on('pageerror', lambda e: record['errors'].append(str(e)))
        page.on('console', lambda e: record['errors'].append(e.text) if e.type=='error' else None)
        page.on('response', lambda r: record['errors'].append([r.status,r.url]) if r.status>=400 else None)
        page.on('requestfailed', lambda r: record['errors'].append([r.failure,r.url[:160]]))
        page.set_default_timeout(18000)

        def shot(name):
            if name not in record['shots']:
                page.screenshot(path=folder/(name+'.jpg'),quality=87)
                record['shots'].append(name)

        def steer(walk):
            for k in sorted(held-set(walk)):
                page.keyboard.up('Key'+k)
            for k in sorted(set(walk)-held):
                page.keyboard.down('Key'+k)
            held.clear()
            held.update(walk)

        try:
            page.goto(url, wait_until='domcontentloaded')
            page.evaluate("""() => {
              function sample(){
                const icons=Array.from(document.querySelectorAll(
                  '.level-medallion img,.flask-slot img,.hot-slot img'
                )).filter(i=>i.getBoundingClientRect().width>0);
                if(icons.length>2){
                  window.firstIcons={count:icons.length,missing:icons.filter(i=>!i.complete||!i.naturalWidth).length};
                }else requestAnimationFrame(sample);
              }
              requestAnimationFrame(sample);
            }""")
            page.locator('#continueGame').click()
            start = last = time.monotonic()
            for n in range(2600):
                f = page.evaluate(READ)
                if f.get('mode')=='results':
                    steer('')
                    page.locator('.results-screen').wait_for()
                    page.wait_for_timeout(1200)
                    record['receipt'] = page.evaluate("window.__ASHEN__.snapshot().campaign.result")
                    record['events'] = page.evaluate("window.__ASHEN__.snapshot().campaign.run.events")
                    if page.locator('[data-soul-gain]').count():
                        summary = page.locator('[data-soul-gain]')
                        record['sand'] = int(summary.get_attribute('data-soul-gain'))
                        record['bank'] = int(summary.get_attribute('data-soul-bank'))
                    shot('result')
                    if page.locator('[data-flip-card="0"]').count():
                        page.locator('[data-flip-card="0"]').click()
                        page.wait_for_timeout(680)
                        shot('flip')
                    if page.locator('[data-quarry-open]').count():
                        page.locator('[data-quarry-open]').click()
                        page.wait_for_timeout(340)
                        line = page.locator('[data-quarry-kind=line]')
                        if branch=='road' and line.count() and line.is_enabled():
                            line.click()
                        shot('quarry')
                        apply = page.locator('[data-quarry-apply]')
                        if apply.count() and apply.is_enabled():
                            before = page.evaluate("window.__ASHEN__.snapshot().campaign.runes")
                            apply.click()
                            assert before==page.evaluate("window.__ASHEN__.snapshot().campaign.runes")
                            apply.click()
                            page.wait_for_timeout(400)
                            shot('tempered')
                            record['tempered'] = page.locator('[data-quarry-receipt]').inner_text()
                            assert before-180==page.evaluate("window.__ASHEN__.snapshot().campaign.runes")
                    break
                if time.monotonic()-last > 180 or time.monotonic()-start > 420:
                    raise RuntimeError('stalled: '+str(f)[:420])
                if 'room' not in f:
                    steer('')
                    page.wait_for_timeout(100)
                    continue
                assert f['job']==job
                r = f['room']
                room = rooms[r]
                if not record['rooms'] or r != record['rooms'][-1]:
                    print(profile.stem,slug,r,round(f['player'][3]),flush=True)
                    record['rooms'].append(r)
                    last = time.monotonic()
                    steer('')
                    if room.get('chief'):
                        record['atBoss'] = f['player'][3:6]
                if f.get('move'):
                    moves.add(f['move'])
                if f.get('soul') and f['soul'].get('pulse'):
                    record['soul']=f['soul']['id']
                    shot('soul')
                if f['enemies']:
                    if room.get('chief'):
                        sprite = page.evaluate("window.__ASHEN__.art().find(a=>a.uid.endsWith('/chief'))?.sprite")
                        if sprite:
                            frames.add(str(sprite['frame']))
                            record['texture'] = sprite['texture']
                        foe = f['enemies'][0]
                        if foe[9]:
                            attacks.add(foe[9])
                            if '-pressure' in foe[9] or '-outreach' in foe[9]:
                                shot('counter')
                        for zone in f['zones']:
                            source=zone[6] or ''
                            if '-blaze-' in source:
                                trials.add(source)
                                if 0 < zone[4] < .84:
                                    shot('trial-'+source.split('-blaze-')[-1])
                        if f['zones'] and foe[3]==2:
                            shot('ritual')
                        elif foe[3]==2:
                            shot('phase2')
                        elif f['time'] > .25:
                            shot('chief')
                            if f['time'] > 2 and foe[4]:
                                shot('duel')
                    elif f['time'] > .45:
                        shot('room-'+r)
                    walk, key = attack(f, slug, n, assault)
                elif f.get('opening') is not None:
                    walk, key = '', None
                else:
                    walk, key = advance(f,room,branch)
                steer(walk)
                if key:
                    code = ('Digit'+key if key.isdigit() else 'Key'+key) if len(key)==1 else key
                    page.keyboard.press(code,delay=28)
                page.wait_for_timeout(75 if key else 96)
            assert record.get('receipt'), 'no settlement'
            record['firstIcons']=page.evaluate('window.firstIcons')
            assert record['firstIcons']['count'] and not record['firstIcons']['missing'],record['firstIcons']
            if 'chief' in record['rooms']:
                assert record.get('texture')=='actor:cross-'+slug,record.get('texture')
            if record['receipt']['reason']=='victory':
                assert record['rooms'][-1]=='chief' and branch in record['rooms']
                assert record['receipt']['visited']==len(record['rooms'])
                if data['difficulty']=='challenge':
                    assert record.get('tempered'), 'expected a paid rematch upgrade'
                    assert record.get('sand') in (2,3) and record['sand']==record['bank'],record
            else:
                assert not record.get('sand'), 'no currency after a defeat'
            assert not record['errors'],record['errors']
        except Exception:
            shot('stopped')
            raise
        finally:
            record.update(moves=sorted(moves),bossFrames=sorted(frames),bossMoves=sorted(attacks),trials=sorted(trials))
            (folder/'run.json').write_text(json.dumps(record,ensure_ascii=False,indent=2))
    print(profile.stem,record['receipt']['reason'],record['receipt']['seconds'],flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site',type=Path)
    parser.add_argument('profiles',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--shell',type=Path)
    parser.add_argument('--workers',type=int,choices=(1,2,3,4),default=1)
    parser.add_argument('--cases',nargs='+')
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--assault',action='store_true',help='Do not time guards, dodges or ritual responses')
    modes.add_argument('--cold-hud',action='store_true',help='Only check cold roster and HUD on desktop and touch')
    args=parser.parse_args()
    site=args.site.resolve()
    assert (site/'assets/manifest-v2.json').exists() and not args.output.resolve().is_relative_to(site)
    if args.shell:
        assert args.shell.resolve().stem=='chrome-headless-shell'
    cases=sorted(args.profiles.glob('*.json'))
    if args.cases:
        cases=[args.profiles/(s+'.json') for s in args.cases]
    assert cases
    args.output.mkdir(parents=True,exist_ok=False)
    with ReplayServer(('127.0.0.1',0),partial(Static,directory=str(site))) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        url=f'http://127.0.0.1:{server.server_port}/'

        def batch(group):
            with sync_playwright() as pw:
                flags=['--mute-audio','--enable-gpu']
                if sys.platform=='darwin':
                    flags+=['--use-angle=metal','--use-gl=angle']
                with pw.chromium.launch(executable_path=args.shell,headless=True,args=flags) as browser:
                    failures=[]
                    for profile in group:
                        try:
                            if args.cold_hud:
                                cold_hud(browser,url,profile,args.output/profile.stem)
                            else:
                                play(browser,url,profile,args.output/profile.stem,args.assault)
                        except Exception as exc:
                            failures.append((profile.stem,str(exc)[:400]))
                            print('FAILED',failures[-1],flush=True)
                    if failures:
                        raise RuntimeError(failures)
        try:
            with ThreadPoolExecutor(max_workers=args.workers) as pool:
                list(pool.map(batch,[cases[i::args.workers] for i in range(min(args.workers,len(cases)))]))
        finally:
            server.shutdown()
            thread.join()


if __name__=='__main__':
    main()
