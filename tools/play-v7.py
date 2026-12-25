"""Replay seven fresh characters in a staged Pages release. Never opens a user profile."""
import argparse
import functools
import json
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


ROSTER = ('swordsman', 'mage', 'paladin', 'assassin', 'guardian', 'priest', 'elementalist')
# At each edge wait n rendered 16ms steps. Include the recovery on each reversal.
STEPS = [('DJ',4),('D',3),('A',4),('A',4),('AJ',4),('A',4),('A',6),('D',5),
         ('DJ',4),('D',4),('D',5),('DU',7),('D',7),('D',6),('D',7),('I',9),
         ('',7),('',7),('O',7),('',8),('',7)]
READ = """() => {
 const s=window.__ASHEN__.snapshot(), f=s.combat, a=f.player.action;
 return {hero:s.campaign.profession??s.campaign.classId, effects:s.campaign.settings.effects,
  time:f.time, x:f.player.x, pose:f.player.pose, dir:a?.dir, move:a?.id, hp:f.enemies.map(e=>e.hp)};
}"""


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def require(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def check(browser, url, out, job, phone=False, stride=False):
    errors = []
    width, height = (390,844) if phone else (1280,720)
    name = 'phone' if phone else job
    with browser.new_context(viewport=dict(width=width,height=height),has_touch=phone) as ctx:
        page = ctx.new_page()
        # Phaser schedules frames at boot. Installing later leaves an existing
        # request on the real clock when we pause the remaining callbacks.
        if not phone:
            page.clock.install()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda e: errors.append(e.text) if e.type=='error' else None)
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status>=400 else None)

        def shot(label):
            page.screenshot(path=out/f'{name}-{label}.jpg', quality=89)

        page.goto(url,wait_until='domcontentloaded')
        roster = page.locator('.hall-row button')
        roster.last.wait_for()
        require(roster.count()==7,'incomplete roster')
        roster.nth(ROSTER.index(job)).click()
        if phone or job=='swordsman' and not stride:
            page.wait_for_timeout(360)
            shot('hall')
        page.locator('#startPrologue').tap() if phone else page.locator('#startPrologue').click()
        skip = page.locator('[data-story-skip]')
        skip.wait_for()
        if phone or job=='swordsman' and not stride:
            page.wait_for_timeout(1350)
            shot('prologue')
        skip.tap() if phone else skip.click()
        page.wait_for_function("""() => {
          const s=window.__ASHEN__.snapshot();
          return !s.paused && s.combat.time>0 && !!document.querySelector('[data-combat-slot]');
        }""")
        start = page.evaluate(READ)
        require(start['hero']==job and start['effects'], f'{job} did not start with effects')
        if stride:
            # Separate departure leaves the original DJ -> AJ -> DJ timing intact.
            # Measure the displayed Phaser frame, including the trimmed sword atlas.
            page.clock.pause_at((page.evaluate('Date.now()')+235)/1000)
            page.clock.run_for(32)
            page.keyboard.down('KeyD')
            frames = {}
            for _ in range(46):
                page.clock.run_for(16)
                art = page.evaluate("""() => {
                  const hero=window.__ASHEN__.art()[0], s=hero?.sprite;
                  const c=window.__ASHEN__.framing().find(v=>v.scene===window.__ASHEN__.snapshot().scene);
                  if(!s?.visible || hero.pose!=='run' || !c)return null;
                  return {...s,screenX:(s.x-c.left)*c.zoom,screenY:(s.y-c.top)*c.zoom};
                }""")
                if not art:
                    continue
                key = (art['texture'],art['frame'])
                if key in frames:
                    continue
                frames[key]=art
                clip = dict(x=max(0,int(art['screenX'])-146),y=int(art['screenY'])-205,width=292,height=240)
                page.screenshot(path=out/f'{name}-step-{len(frames)-1}.jpg',clip=clip,quality=94)
                if len(frames)==8:
                    break
            page.keyboard.up('KeyD')
            (out/f'{name}-stride.json').write_text(json.dumps(list(frames.values()),indent=2))
            require(len(frames)==8 and page.evaluate(READ)['x']>start['x']+30,
                    f'{job}: missing running drawings or no foot travel {list(frames)}')
        elif phone:
            page.wait_for_timeout(350)
            shot('controls')
            require(page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'horizontal overflow')
            buttons = page.locator('[data-combat-slot]:visible')
            require(buttons.count()==3, 'missing core buttons')
            for i in range(3):
                b = buttons.nth(i).bounding_box()
                require(b and b['width']>=44 and b['height']>=44 and b['x']>=0 and
                        b['x']+b['width']<=width and b['y']+b['height']<=height, f'touch slot {i}: {b}')
            buttons.first.tap()
            page.wait_for_function("Object.values(window.__ASHEN__.snapshot().combat.player.cooldowns).some(v=>v>0)")
            shot('touch')
        else:
            # Freeze only the browser clock. Real input, contact and scene updates still run.
            page.clock.pause_at((page.evaluate('Date.now()')+220)/1000)
            page.clock.run_for(32)
            held = set()
            tape = []
            for idx,(keys,ticks) in enumerate([('D',24)]+STEPS):
                for k in sorted(held-set(keys)):
                    page.keyboard.up('Key'+k)
                for k in sorted(set(keys)-held):
                    page.keyboard.down('Key'+k)
                held = set(keys)
                page.clock.run_for(ticks*16)
                if not idx:
                    moved=page.evaluate(READ)
                    require(moved['x']>start['x']+30,f'{job}: forward step lost {start} -> {moved}')
                if idx:
                    tape.append(page.evaluate(READ))
                    shot(idx-1)
            (out/f'{name}.json').write_text(json.dumps(tape,indent=2),encoding='utf-8')
            swings = [tape[i] for i in (1,5,9)]
            require([s.get('dir') for s in swings]==[1,-1,1], f'{job}: lost reversal')
            require(len({s.get('move') for s in swings})==3, f'{job}: broken light chain')
            require(sum(tape[-1]['hp'])<sum(start['hp']), f'{job}: no real contact')
            installed=page.locator('[data-combat-slot]:visible').evaluate_all("els=>els.map(b=>b.dataset.combatSkill)")
            require(len(set(installed))==len(installed)==3,f'{job}: missing or duplicate starter art')
            for move in installed:
                require(any(f.get('move')==move for f in tape), f'{job}: {move} did not start')
        require(not errors, (name,errors))
        print(name, 'stride OK' if stride else 'OK', flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site',type=Path,help='Output of tools/stage-pages.mjs')
    parser.add_argument('screens',type=Path,help='New output directory, outside the published site')
    parser.add_argument('--shell',type=Path,help='Existing Playwright chrome-headless-shell executable')
    args=parser.parse_args()
    if args.shell:
        require(args.shell.resolve().stem=='chrome-headless-shell','only the standalone headless shell is supported')
    root,out=args.site.resolve(),args.screens.resolve()
    require((root/'assets/manifest-v2.json').is_file() and (root/'index.html').is_file(),'not a staged site')
    require(not out.is_relative_to(root),'evidence must stay outside the site')
    out.mkdir(parents=True,exist_ok=False)
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root))) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        url=f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as pw:
                flags=['--mute-audio','--enable-gpu']
                if sys.platform=='darwin':
                    flags+=['--use-angle=metal','--use-gl=angle']
                with pw.chromium.launch(headless=True,args=flags,executable_path=args.shell) as browser:
                    for hero in ROSTER:
                        check(browser,url,out,hero)
                        check(browser,url,out,hero,stride=True)
                    check(browser,url,out,'swordsman',phone=True)
        finally:
            server.shutdown()
            thread.join()


if __name__=='__main__':
    main()
