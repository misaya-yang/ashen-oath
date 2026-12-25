"""Record continuous player motion against an archived or current production build."""
import argparse
import json
from pathlib import Path
from statistics import mean
from urllib.parse import urlparse

from preset_keys import preset_keys
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium', required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--archive', type=Path, help='Snapshot root containing assets/ and build/.')
parser.add_argument('--build', type=Path, help='Use this local build and the workspace assets/.')
parser.add_argument('--check-movement-art', action='store_true', help='Assert the updated locomotion and attack frames.')
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
origin = 'http://localhost:8080/'
professions = ('paladin', 'assassin', 'guardian', 'priest', 'elementalist', 'swordsman', 'mage')
sample_expression = """() => {
    const game=window.__ASHEN__, c=game.snapshot().combat, p=c.player;
    const drawn=game.art().find(a=>a.uid==='player'), s=drawn.sprite, g=drawn.geometry;
    return {time:c.time,hp:p.hp,pose:p.pose,move:p.action?.id,phase:p.action?.phase,charge:p.charge,
        dir:p.dir,x:p.x,y:p.y,z:p.z,texture:g.texture,frame:g.frame,scale:g.scale,
        widthScale:s.scaleX/g.scale,heightScale:s.scaleY/g.scale,foot:[s.x,s.y],stagger:p.stagger};
}"""


def use_local_build(route):
    path = urlparse(route.request.url).path.lstrip('/') or 'index.html'
    base = args.archive or Path.cwd()
    target = base / path if path.startswith('assets/') else (args.build or base / 'build') / path
    if target.is_file():
        route.fulfill(path=target)
    else:
        route.fulfill(status=404, body='Missing ' + path)


def record(browser, profession):
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    if args.archive or args.build:
        page.route(origin+'**', use_local_build)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
    page.clock.install()
    page.goto(origin, wait_until='networkidle')
    build = page.locator('[data-running-build]').get_attribute('data-running-build')
    page.get_by_role('button', name='进入演武场', exact=False).click()
    page.locator(f'[data-practice-class="{profession}"]').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Training'")
    physical=preset_keys(page)
    page.clock.pause_at(page.evaluate('Date.now()') + 100)
    out = args.output / profession
    out.mkdir(exist_ok=True)
    states = {}
    shots = {}

    def sample():
        return page.evaluate(sample_expression)

    def shot(label, state):
        if label not in shots:
            shots[label] = state
            page.screenshot(path=out / f'{label}.jpg', type='jpeg', quality=95)

    def advance(label, count, keys=(), capture=None):
        for key in keys:
            page.keyboard.down(key)
        frames = states.setdefault(label, [])
        for i in range(count):
            page.clock.run_for(17)
            state = sample()
            frames.append(state)
            if capture:
                capture(state, i)
        for key in keys:
            page.keyboard.up(key)

    def restart():
        page.keyboard.press('KeyT')
        page.clock.run_for(120)

    shot('idle', sample())
    seen_run = set()
    def capture_run(state, _):
        key = state['texture'], state['frame']
        if state['pose'] == 'run' and key not in seen_run:
            shot(f'run-{len(seen_run)}', state)
            seen_run.add(key)

    advance('run-right', 33, ['KeyD'], capture_run)
    advance('reverse', 26, ['KeyA'], lambda state, i: shot('turn', state) if state['pose']=='turn' else None)
    advance('stop', 14)
    page.keyboard.press(physical.jump)
    advance('jump', 55, capture=lambda state, i: shot(state['pose'], state)
            if state['pose'] in ('jump', 'air', 'land') else None)
    restart()
    page.keyboard.press(physical.dodge)
    advance('dodge', 34, capture=lambda state, i: shot(f'dodge-{i}', state) if i in (2, 9, 16) else None)
    restart()
    advance('charge', 82, ['KeyJ'], lambda state, i: shot('charge', state) if (state.get('charge') or 0) >= .95 else None)
    advance('charge-release', 38, capture=lambda state, i: shot('charge-release', state)
            if state.get('phase') == 'active' else None)
    restart()
    page.keyboard.press('KeyU')
    advance('normal-skill', 52, capture=lambda state, i: shot('skill-'+state['phase'], state)
            if state.get('phase') else None)
    restart()
    page.keyboard.press(physical.jump)
    page.clock.run_for(153)
    page.keyboard.press('KeyJ')
    advance('air-attack', 27, capture=lambda state, i: shot('air-attack', state)
            if state.get('phase') == 'active' and state['z'] > 0 else None)
    restart()
    page.keyboard.press('KeyD')
    page.clock.run_for(60)
    page.keyboard.down('KeyD')
    page.clock.run_for(115)
    page.keyboard.press('KeyJ')
    advance('run-attack', 25, capture=lambda state, i: shot('run-attack', state)
            if state.get('phase') == 'active' else None)
    page.keyboard.up('KeyD')
    restart()
    advance('approach', 54, ['KeyD'])
    starting_hp = sample()['hp']
    advance('hurt', 190, capture=lambda state, i: shot('hurt', state)
            if state['hp']<starting_hp and state['stagger']>0 else None)
    (out/'receipt.json').write_text(json.dumps(
        dict(build=build, profession=profession, states=states, shots=shots, errors=errors), indent=2))
    page.close()
    assert not errors, (profession, errors)
    assert {'run-0','run-1','jump','air','land','dodge-9','charge','charge-release',
            'skill-active','air-attack','run-attack','hurt'} <= shots.keys(), (profession, list(shots))
    if args.check_movement_art and profession in professions[:5]:
        assert shots['turn']['texture']=='vault:movement', (profession, shots['turn'])
        support = []
        walk = states['run-right']
        for before, after in zip(walk, walk[1:]):
            same_support = (
                before['texture']==after['texture']=='vault:movement'
                and before['frame']==after['frame'] and before['frame'] in range(20, 25)
            )
            dx = after['x']-before['x']
            if same_support and dx>0:
                support.append((after['foot'][0]-before['foot'][0])/dx)
        assert len(support)>=4 and mean(support)<.46, (profession, support)
        assert all(shots[label]['texture']=='actor:discipline:'+profession
                   for label in ('air-attack','run-attack')), (profession, shots)
        if profession=='elementalist':
            assert shots['air-attack']['move']==shots['run-attack']['move']=='elementalist_normal_1'
        else:
            assert shots['air-attack']['move']=='air_1' and shots['run-attack']['move']=='sword_lunge'
            assert shots['air-attack']['frame']!=shots['run-attack']['frame']
    print(profession, build, len(seen_run), len(sum(states.values(), [])), flush=True)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=['--use-angle=metal'])
    for profession in professions:
        record(browser, profession)
    browser.close()
