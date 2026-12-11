"""Clear a replay hunt with keyboard inputs in an isolated Chromium profile.

Use --before on a release without the hunt to verify the original ordinary exit.
The only injected state is a repository town save obtained in normal play.
"""
import argparse, functools, json, sys, threading
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from start import GameAssetServer, GameRequestHandler

ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('--build', type=Path, required=True)
ap.add_argument('--chromium', required=True)
ap.add_argument('--output', type=Path, required=True)
stages={
    'rootcourt':('折弓岗',['path'],'kiln',(970,478),1280,'soot_token',2),
    'belltower':('止钟梯',['market','script'],'choir',(1090,386),1390,'bell_chip',2),
    'tidalwell':('退潮索桥',['steps'],'sluice',(1195,508),1500,'salt_bead',2),
    'bonepass':('逆风兽径',['trench','ribs'],'camp',(1120,473),1390,'bone_pin',2),
    'sunworks':('卸渣副轨',['lift'],'crucible',(1168,403),1470,'sun_rivet',2),
    'hollowthrone':('无名内廊',['namegate','court'],'axis',(1160,476),1460,'black_foil',3),
}
ap.add_argument('--dungeon', choices=stages, default='rootcourt')
ap.add_argument('--before', action='store_true')
args = ap.parse_args()
build, out = args.build.resolve(), args.output
title, path, old_door, chest, width, material, expected_waves=stages[args.dungeon]
fixture='cxrp-swordsman-post-q5-ending-gate' if args.dungeon=='rootcourt' else 'cxrp-swordsman-native-ending'
out.mkdir(parents=True, exist_ok=True)

class Served(GameRequestHandler):
    def translate_path(self, target):
        p = unquote(urlsplit(target).path).lstrip('/')
        base, rel = (ROOT/'assets', p[7:]) if p.startswith('assets/') else (build, p or 'index.html')
        dest = (base/rel).resolve()
        return str(dest if dest.is_relative_to(base.resolve()) else base/'__invalid_path__')

with GameAssetServer(('127.0.0.1', 0), functools.partial(Served, directory=str(build))) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path=args.chromium, args=['--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width':1280,'height':720})
    page = ctx.new_page()
    missing, errors = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda r: missing.append(r.url) if r.status>=400 else None)
    raw = (ROOT/'tests/v2/fixtures'/(fixture+'.raw.json')).read_text()
    page.add_init_script("if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2',"+json.dumps(raw)+")")
    page.clock.install()
    page.goto('http://127.0.0.1:'+str(server.server_port)+'/', wait_until='networkidle')
    build_id = page.locator('[data-running-build]').get_attribute('data-running-build')
    page.locator('#continueGame').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    page.keyboard.press('Tab')
    page.locator(f'[data-dungeon="{args.dungeon}"]').click()
    if args.before:
        assert page.get_by_label('回程追猎').count()==0
    else:
        assert title in page.get_by_label('回程追猎').inner_text()
        page.get_by_label('回程追猎').scroll_into_view_if_needed()
        page.screenshot(path=str(out/'map.jpg'),type='jpeg',quality=85)
    page.locator('#enterDungeon').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    page.clock.pause_at(page.evaluate('Date.now()')+160)
    held=set()
    def snap():
        return page.evaluate('''()=>{const s=window.__ASHEN__.snapshot(),r=s.campaign.run,c=s.combat;
        return {scene:s.scene,room:r?.room,next:s.interaction,complete:c?.complete,p:c?.player,
          enemies:c?.enemies.filter(e=>!e.dead),coins:r?.earned,slain:r?.slain,path:r?.path,claims:s.campaign.claims};}''')
    def hold(want):
        for key in held-want: page.keyboard.up(key)
        for key in want-held: page.keyboard.down(key)
        held.clear();held.update(want)
    def walk(x,y,goal,limit=250):
        for _ in range(limit):
            s=snap()
            if goal(s):hold(set());return s
            p=s['p'];dx=x-p['x'];dy=y-p['y']
            want=({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>5 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>5 else set())
            hold(want);page.clock.run_for(55)
        hold(set()); raise AssertionError(('walk',x,y,s['room'],s['next'],s['p']['x'],s['p']['y']))
    def fight(room):
        observed=set()
        for i in range(630):
            s=snap()
            assert s['room']==room and s['p'] and not s['p']['dead'],(room,i,s['room'],s.get('p',{}).get('hp'))
            if s['complete']:
                hold(set());return sorted(observed)
            es=s['enemies'];p=s['p']
            observed.update(int(e['statuses'].get('pack',0)) for e in es)
            if es:
                e=min(es,key=lambda z:abs(z['x']-p['x'])+abs(z['y']-p['y'])*1.65)
                dx,dy=e['x']-p['x'],e['y']-p['y']
                want=({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>60 or dx*p['dir'] < -3 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>10 else set())
                hold(want)
                if abs(dx)<144 and abs(dy)<45:
                    if i%23==2: page.keyboard.press('KeyI')
                    elif i%17==1: page.keyboard.press('KeyU')
                    elif i%3==0: page.keyboard.press('KeyJ')
                if p['hp'] < .55*p['maxHp'] and p['flasks'] and i%10==0:page.keyboard.press('KeyQ')
            else: hold(set())
            page.clock.run_for(86)
        raise AssertionError(('fight timeout',room,s['p']['hp'],[e['uid'] for e in s['enemies']]))
    def reach(x,y,key):
        def found(s):return s['room']=='chief' or (s['next'] or {}).get('id')==key
        return walk(x,y,found)
    def door(x,y,key):
        old=snap()['room']
        def ready(s):return s['room']!=old or ((s['next'] or {}).get('id')==key and s['next'].get('open'))
        s=walk(x,y,ready)
        if s['room']==old:page.keyboard.press('KeyE')
        for _ in range(120):
            page.clock.run_for(50)
            if snap()['room']==key:break
        assert snap()['room']==key,(old,key,snap()['next'])
    first=fight(path[0])
    for gate in path[1:]:
        door(1177,381,gate);fight(gate)
    if args.before:
        page.clock.run_for(180)
        page.screenshot(path=str(out/'ordinary-fork.jpg'),type='jpeg',quality=85)
        door(1177,449,old_door)
        result={'build':build_id,'ordinaryDoor':old_door,'pathWaves':first}
    else:
        page.clock.run_for(180)
        assert '下门追猎' in page.locator('.location-hud p').inner_text()
        page.screenshot(path=str(out/'fork.jpg'),type='jpeg',quality=85)
        door(1177,519,'return-hunt')
        page.clock.run_for(160)
        # The map's advice must be visible while the actual wave is alive.
        tactic=page.locator('.location-hud p').inner_text()
        assert any(word in tactic for word in ['弓手','提炉者','鱼叉','奔兽','弩卫','游影']),tactic
        huntWaves=fight('return-hunt')
        assert huntWaves==list(range(expected_waves)),huntWaves
        cache='return-hunt-cache'
        s=reach(*chest,cache)
        before=s['coins']['drops'].get(material,0)
        page.keyboard.press('KeyE');page.clock.run_for(160)
        after=snap();assert after['coins']['drops'][material]==before+2 and after['claims'].get('return-hunt:'+args.dungeon+':cache')
        page.screenshot(path=str(out/'opened-cache.jpg'),type='jpeg',quality=85)
        door(width-103,449,'chief')
        s=snap();assert s['path']==[*path,'return-hunt','chief']
        result={'build':build_id,'dungeon':args.dungeon,'fixture':fixture,'path':s['path'],'pathWaves':first,
                'huntWaves':huntWaves,'tactic':tactic,'huntKills':len(s['slain']['return-hunt']),'cacheMaterial':after['coins']['drops'][material]-before}
    assert not errors and not missing,(errors,missing)
    (out/'passage.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(result,ensure_ascii=False),flush=True);ctx.close();b.close();server.shutdown()
