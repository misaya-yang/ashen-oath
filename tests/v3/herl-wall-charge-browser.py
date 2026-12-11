"""Read-only observer + actual keyboard in a fresh first-chapter boss save. No actor/debug writes."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--chromium', required=True)
p.add_argument('--build', required=True, type=Path)
p.add_argument('--output', required=True, type=Path)
p.add_argument('--baseline', action='store_true', help='capture an old build without requiring the repaired contract')
args = p.parse_args()
build = args.build.resolve()
args.output.mkdir(parents=True, exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        rel = Path(super().translate_path(path)).relative_to(build)
        return str((ROOT if rel.parts[:1] == ('assets',) else build) / rel)

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=build))
server.handle_error = lambda *_: None
Thread(target=server.serve_forever, daemon=True).start()
raw = (ROOT / 'tests/v2/fixtures/first-rootcourt-chief-thorn.raw.json').read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium, headless=True, args=['--no-sandbox', '--use-angle=metal'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2'," + json.dumps(raw) + ")")
    page.clock.install()
    page.goto(f'http://127.0.0.1:{server.server_port}', wait_until='networkidle')
    page.locator('#continueGame').click()
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Dungeon'")
    page.clock.pause_at(page.evaluate('Date.now()') + 150)
    state = "window.__ASHEN__.snapshot()"
    held = set()

    def advance_to(target):
        # Phaser is driven by rAF; two page loads need not start in the same
        # display frame. Schedule keys on simulation ticks, not elapsed DOM ms.
        for _ in range(120):
            current = page.evaluate("window.__ASHEN__.snapshot().combat?.time ?? null")
            if current is None or current + 1e-6 >= target:
                return
            page.clock.run_for(max(16, min(80, int((target - current) * 1000) - 7)))
        raise RuntimeError(f"combat clock did not reach {target}")

    def keys(wanted):
        for k in sorted(held - wanted):
            page.keyboard.up(k)
        for k in sorted(wanted - held):
            page.keyboard.down(k)
        held.clear()
        held.update(wanted)

    trace, events, screens = [], {}, {}
    chosen, tapped = None, False
    advance_to(.50)
    for _ in range(700):
        v = page.evaluate(state)
        if v['scene'] != 'Dungeon':
            break
        c = v['combat']
        a = next(z for z in c['enemies'] if z['uid'] == 'chief/chief')
        h = c['player']
        if a['dead'] or h['dead']:
            break
        act = a['action'] or {}
        if not chosen and act.get('id') == 'armor_charge':
            dest = a['target']
            # Pick the same, naturally selected north-wall charge on both builds.
            if dest['y'] <= 332.01 and a['y'] > 500:
                chosen = {'start': [a['x'], a['y']], 'hero': [h['x'], h['y']], 'target': dest, 'time': c['time'] - act['elapsed'],
                          'active': act['active'], 'bossHp': a['hp'], 'heroHp': h['hp'], 'poise': a['poise']}
        if chosen:
            t = c['time'] - chosen['time']
            for e in page.evaluate('window.__ASHEN__.events()'):
                if e['time'] + 1e-6 >= chosen['time'] and (e.get('moveId') in ('armor_charge', 'boss_execute') or e['type'] == 'hit'):
                    events[e['id']] = e
            art = page.evaluate("window.__ASHEN__.art().find(a=>a.uid==='chief/chief').geometry")
            trace.append({'t': round(t, 3), 'foe': [round(a['x'], 2), round(a['y'], 2), a['hp']], 'hero': [round(h['x'], 2), round(h['y'], 2), h['hp']],
                          'phase': act.get('phase'), 'move': act.get('id'), 'pose': a['pose'], 'opening': round(a['statuses'].get('opening', 0), 3),
                          'collapse': a['statuses'].get('bossCollapse', 0), 'poise': a['poise'],
                          'texture': art['texture'], 'frame': art['frame'], 'hud': page.locator('.boss-hud').inner_text()})
            for tag, at in [('01-tell', .42), ('02-launch', .84), ('03-impact', 1.28), ('04-opening', 1.50), ('05-counter', 1.90)]:
                if t >= at and tag not in screens:
                    page.screenshot(path=str(args.output / (tag + '.jpg')), type='jpeg', quality=88)
                    screens[tag] = trace[-1]
            # Step sideways after intent locks; turn and cut once in its recovery.
            # A diagonal bait starting in mid-lane exits north, then approaches
            # from behind; if already on the rail, sidestep right and turn back.
            if chosen['hero'][1] > 370:
                keys({'KeyW'} if t < .76 else {'KeyD'} if 1.28 <= t < 1.70 else set())
            else:
                keys({'KeyD'} if t < .48 else {'KeyA'} if 1.27 <= t < 1.57 else set())
            if t >= 1.73 and not tapped:
                page.keyboard.press('KeyJ')
                tapped = True
            if t > 2.65:
                break
            advance_to((round(c['time'] * 60) + 2) / 60)
        else:
            # Stay a sword dash away horizontally, on the opposite depth rail.
            ty = 563 if a['y'] < 450 else 335
            tx = a['x'] - 210 if a['x'] > c['width'] * .5 else a['x'] + 210
            wanted = set()
            if abs(tx - h['x']) > 15:
                wanted.add('KeyD' if tx > h['x'] else 'KeyA')
            if abs(ty - h['y']) > 8:
                wanted.add('KeyS' if ty > h['y'] else 'KeyW')
            keys(wanted)
            advance_to((round(c['time'] * 60) + 5) / 60)
    keys(set())
    evidence = {'charge': chosen, 'screens': screens, 'events': list(events.values()), 'trace': trace, 'errors': errors}
    (args.output / 'trace.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=2))
    assert not errors and chosen and len(screens) == 5, (errors, chosen, list(screens))
    if not args.baseline:
        impacts = [e for e in events.values() if e['type'] == 'land' and e.get('kind') == 'wall-impact']
        gaps = [e for e in events.values() if e.get('moveId') == 'armor_charge' and e.get('phase') == 'opening']
        hits = [e for e in events.values() if e['type'] == 'hit' and e.get('actorId') == 'player' and e.get('targetId') == 'chief/chief']
        assert len(impacts) == len(gaps) == 1 and gaps[0]['duration'] == 1.2
        assert gaps[0]['time'] == impacts[0]['time'] and abs(impacts[0]['y'] - 332) < .01
        assert chosen['active'] < .72 and hits and gaps[0]['time'] < hits[0]['time'] < gaps[0]['time'] + 1.2
        assert not any(e.get('moveId') == 'boss_execute' or e['type'] == 'hit' and e.get('targetId') == 'player' for e in events.values())
        assert screens['04-opening']['pose'] == 'knockdown' and screens['04-opening']['frame'] == 4
        assert '撞墙跪地' in screens['04-opening']['hud'] and not screens['04-opening']['collapse']
    browser.close()
server.shutdown()
