"""Play actual campaign saves with native keys against the production bundle.
Example: uv run --no-project --with playwright python tests/v4/m1-encounters-browser.py
"""
import argparse
import json
from subprocess import check_output
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium')
parser.add_argument('--build',type=Path,default=root/'build')
parser.add_argument('--output',type=Path,default=root/'design/playtest/v4/V4-M1')
parser.add_argument('--scene',nargs='+',choices=['herl','bell','elite','rise','before','after'],default=['herl','bell','elite','rise','after'])
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
args.build=args.build.resolve()
tag=next((args.build/'app').glob('game-*.js')).stem.removeprefix('game-')
fixtures={
 'herl':'first-rootcourt-chief-thorn',
 'before':'first-rootcourt-chief-thorn',
 'rise':'first-rootcourt-chief-thorn',
 'elite':'first-sword-bell-vestry-natural-cpu',
 'after':'first-rootcourt-chief-thorn',
}


class Build(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        rel=Path(super().translate_path(path)).relative_to(args.build)
        return str((root if rel.parts[:1]==('assets',) else args.build)/rel)
    def log_message(self,*_):
        pass


def play(browser,scene):
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    # A v2 in-progress tower save deliberately retains the old boss. Use the
    # campaign's own departure, kill credit and room APIs to generate a new run.
    if scene=='bell':
        fixture=check_output(['node','tests/v4/m1-bell-entry.mjs'],cwd=root,text=True)
    else:
        fixture=(root/'tests/v2/fixtures'/(fixtures[scene]+'.raw.json')).read_text()
    page.add_init_script("if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2',"+json.dumps(fixture)+")")
    page.clock.install()
    page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='networkidle')
    fault=page.locator('.fatal-message')
    if fault.count():
        raise RuntimeError((fault.text_content(),errors))
    page.locator('#continueGame').click(timeout=5000)
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Dungeon'")
    page.clock.pause_at(page.evaluate('Date.now()')+200)
    held=set()
    def keys(wanted):
        for k in sorted(held-wanted):
            page.keyboard.up(k)
        for k in sorted(wanted-held):
            page.keyboard.down(k)
        held.clear()
        held.update(wanted)
    receipt={}
    def capture(name,**readout):
        if name in receipt:
            return
        page.screenshot(path=str(args.output/f'{tag}-{scene}-{name}.jpg'),type='jpeg',quality=92)
        receipt[name]={'time':round(f['time'],3),'combo':f['combo'],'hp':p['hp'],'target':boss['hp'],
                       'stance':boss['poise'],'action':a.get('id'),'phase':boss['phase'],**readout}
        print(scene,name,receipt[name],flush=True)
    last=None
    for i in range(500):
        v=page.evaluate('window.__ASHEN__.snapshot()')
        if v['scene']!='Dungeon':
            break
        f=v['combat']
        p=f['player']
        boss=next((e for e in f['enemies'] if e['boss'] or e['elite'] or e.get('tier')=='elite'),None)
        if not boss or p['dead']:
            break
        a=boss.get('action') or {}
        # A lethal execution and its kill can arrive in one fixed step.
        # Check the actual contact before ending observation on a dead boss.
        if scene=='herl':
            executions=page.evaluate('window.__ASHEN__.events().filter(e=>e.moveId==="boss_execute"&&e.type==="hit")')
            if executions and executions[-1]['data'].get('executionFinale'):
                hit=executions[-1]
                assert hit['targetId']==boss['uid'] and hit['amount']>0,hit
                capture('execution',damage=hit['amount'])
                if 'combo' in receipt:
                    break
        if boss['dead']:
            break
        state=boss['statuses']
        down=state.get('bossCollapse',0)
        dx,dy=boss['x']-p['x'],boss['y']-p['y']
        distance=abs(dx)+abs(dy)*1.5
        cast=a.get('id','')
        warn=a.get('phase')=='startup'
        pose=a.get('graphPose')
        if (cast,pose)!=last:
            last=(cast,pose)
            print(scene,i,round(f['time'],2),cast,pose,round(distance),p['hp'],boss['hp'],boss['poise'],flush=True)
        if scene in ('before','after'):
            if warn and distance<190:
                capture('hud')
                break
        if scene=='rise':
            if p['statuses'].get('rebound',0)>0:
                page.clock.run_for(315)
                capture('hold',remaining=p['statuses']['rebound'])
                break
            if p['statuses'].get('reboundWindow',0)>0:
                keys({'ShiftLeft'})
                page.clock.run_for(66)
                continue
        if scene=='elite':
            ribbon=page.locator('.target-ribbon[data-elite]')
            if ribbon.count() and ribbon.locator('[data-affix]').count()==2:
                capture('paired',affixes=boss['affixes'],badges=ribbon.locator('[data-affix]').all_text_contents())
                break
        if scene=='bell' and warn and pose and ('cadence' in cast or 'reprise' in cast):
            if a['elapsed']>=a['startup']*.61:
                chain=cast.split(':')[0]
                capture(chain+'-'+pose,pose=pose)
                if sum(k.startswith(chain+'-') for k in receipt)>=3:
                    break
        if scene=='herl':
            if down>4.16 and page.locator('.boss-hud').count():
                capture('collapse',remaining=down)
            if 1.35<down<3.05 and f['combo']>=2 and page.locator('.boss-lives [data-ghost="hold"]').count():
                capture('combo',remaining=down)
            if .3<down<=1.15 and distance<144:
                if '压轴' in page.locator('.boss-hud').text_content():
                    capture('finale',remaining=down)
                page.keyboard.press('KeyE')
        wanted=set()
        if abs(dx)>(132 if scene=='rise' else 67) or dx*p['dir']<0:
            wanted.add('KeyD' if dx>0 else 'KeyA')
        if abs(dy)>12:
            wanted.add('KeyS' if dy>0 else 'KeyW')
        cd=p['cooldowns']
        can_move=not p['stagger'] and not p['statuses'].get('down')
        if scene=='herl' and warn and a['startup']-a['elapsed']<=.13 and distance<245 and can_move and not cd.get('dodge'):
            keys({'KeyW' if p['y']>430 else 'KeyS'})
            page.keyboard.press('ShiftLeft')
        else:
            keys(wanted)
            if can_move and p['hp']<p['maxHp']*.46 and p['flasks'] and not cd.get('heal') and not down:
                page.keyboard.press('KeyQ')
            elif scene in ('herl','elite') and distance<142 and can_move:
                slots=v['campaign']['books']['swordsman']['equipped']
                attack=next((k for j,k in enumerate(('KeyU','KeyI','KeyO','KeyP')) if slots[j] and slots[j]!='ashen_step' and not cd.get(slots[j])),None)
                if down:
                    if down>1.76 and i%5==0:
                        page.keyboard.press('KeyJ')
                elif i%5==0 and attack:
                    page.keyboard.press(attack)
                elif i%3==0:
                    page.keyboard.press('KeyJ')
        page.clock.run_for(72)
    keys(set())
    if errors:
        raise RuntimeError(errors)
    page.close()
    return receipt


with ThreadingHTTPServer(('127.0.0.1',0),partial(Build,directory=args.build)) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        shots={}
        for name in args.scene:
            b=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--use-angle=metal'])
            try:
                shots[name]=play(b,name)
            finally:
                b.close()
    server.shutdown()
if 'herl' in shots:
    assert {'collapse','combo','finale','execution'}<=shots['herl'].keys(),shots['herl']
for title,record in shots.items():
    assert record,title
    if title=='elite':
        assert set(record['paired']['badges'])=={'反震外壳','焚骸余爆'},record
    if title=='bell':
        assert len(set(r['pose'] for r in record.values()))>=3,record
        assert max(r['time'] for r in record.values())-min(r['time'] for r in record.values())<3,record
