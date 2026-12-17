from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer
import argparse,functools,importlib.util,json,math,threading,time

root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description='Verify the actual campaign from new game, first-wave reload, then survey clue and NPC return.')
parser.add_argument('--chromium',required=True)
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('builds',nargs=2,type=Path,metavar=('BASELINE','CANDIDATE'))
args=parser.parse_args()
out=args.out.resolve()
out.mkdir(parents=True,exist_ok=True)
builds=[p.resolve() for p in args.builds]
# Reuse the production startup server and its validation/headers, not Vite dev.
spec=importlib.util.spec_from_file_location('entry',root/'start.py')
entry=importlib.util.module_from_spec(spec);spec.loader.exec_module(entry)

def play(browser,server,where,is_after):
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page(); page.set_default_timeout(9000); page.clock.install()
    bad=[];err=[]
    page.on('pageerror',lambda e:err.append(str(e)))
    page.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    url=f'http://localhost:{server.server_port}/'
    page.goto(url,wait_until='networkidle')
    page.locator('#newGame').click();page.locator('[data-class=swordsman]').click()
    page.locator('#beginJourney').click();page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
    page.clock.pause_at(page.evaluate('Date.now()')+130)
    held=set()
    def step(ms):page.clock.run_for(ms)
    def snap():
        return page.evaluate("""()=>{const v=window.__ASHEN__.snapshot(),c=v.campaign,b=v.combat;
            return {scene:v.scene,run:c?.run,p:b?.player,t:b?.time,w:b?.width,complete:b?.complete,enc:b?.encounter,
            e:b?.enemies.filter(e=>!e.dead),inter:v.interaction,lore:c?.lore,panels:v.panels,level:c?.level,
            ground:v?.screen};}""")
    def shot(name):page.screenshot(path=str(where/(name+'.jpg')),type='jpeg',quality=82)
    def keys(want):
        for k in sorted(held-want):page.keyboard.up(k)
        for k in sorted(want-held):page.keyboard.down(k)
        held.clear();held.update(want)
    def press(key,stamp=70):page.keyboard.press(key);step(stamp)
    def wait(where,scene='Dungeon'):
        for _ in range(150):
            a=snap()
            if a['scene']==scene and a.get('p') and (where is None or a.get('run',{}).get('room')==where):return a
            step(40);time.sleep(.008)
        raise AssertionError(snap())
    def go(x,y,epsx=10,epsy=9):
        for _ in range(190):
            a=snap();p=a['p']
            if not p:break
            dx,dy=x-p['x'],y-p['y']
            want=({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>epsx else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>epsy else set())
            if not want:break
            keys(want);step(32)
        keys(set())
    def ready_to_talk():
        page.locator('[data-accept=q1]').wait_for()
    def first_pack(s):return s['e'][0]['statuses']['pack'] if s.get('e') else None
    def fight(stop=None,limit=670):
        trail=[]
        for j in range(limit):
            s=snap()
            if s['complete'] or stop and stop(s):
                keys(set());return s,trail
            p=s['p']; e=s['e']
            if p['dead']:raise AssertionError(('death',s['run']['room'],s['t'],[(x['name'],x['hp']) for x in e],trail[-6:]))
            if j%40==0:trail.append([j,round(s['t'],2),p['hp'],first_pack(s),len(e),[(x['name'],round(x['hp'])) for x in e]])
            if not e:keys(set());step(48);continue
            target=min(e,key=lambda z:abs(z['x']-p['x'])+1.4*abs(z['y']-p['y']))
            dx,dy=target['x']-p['x'],target['y']-p['y']
            want=set()
            reach=72 if target['boss'] else 69
            if abs(dx)>reach or dx*p['dir']< -3:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dy)>15:want.add('KeyS' if dy>0 else 'KeyW')
            keys(want)
            if abs(dx)<122 and abs(dy)<44 and j%3==0:page.keyboard.press('KeyJ')
            if abs(dx)<144 and abs(dy)<42 and j%14==8:page.keyboard.press('KeyU')
            if abs(dx)<121 and abs(dy)<44 and j%23==6:page.keyboard.press('KeyI')
            if p['hp']<p['maxHp']*.58 and p['flasks']>0 and j%13==9:page.keyboard.press('KeyQ')
            step(72)
        raise AssertionError(('timeout',snap()['run']['room'],trail[-10:]))
    def door(key,y):
        a=snap()
        go(a['w']-96,y,12,8)
        if (snap().get('run') or {}).get('room')!=key:press('KeyE',120)
        return wait(key)

    try:
        go(345,438);press('KeyE',130);ready_to_talk()
        if is_after:
            page.locator('.topic-list').get_by_text('问路 · 沉炭旧道',exact=True).click()
            assert '拾炭小径' in page.locator('.spoken').inner_text()
        page.locator('[data-accept=q1]').click();step(90);press('Escape');press('Tab',170)
        page.locator('[data-dungeon=rootcourt]').click();page.locator('#enterDungeon').click();wait('path')
        print(where.name,'entered path',flush=True)
        path,trail=fight(stop=lambda s:bool(s.get('enc',{}).get('arrivals')))
        print(where.name,'first wave marker',path['enc'],flush=True)
        marker=path['enc']['arrivals'];read_before=path['enc']
        page.keyboard.press('Escape');step(75) # game writes the real save through the pause panel
        page.reload(wait_until='networkidle')
        for _ in range(180):
            if page.locator('#continueGame').count():break
            step(60);time.sleep(.01)
        else:raise AssertionError((snap(),bad,err))
        page.locator('#continueGame').click();wait('path')
        s=snap();enc=s['enc']
        shot('read')
        print(where.name,'resume',enc,flush=True)
        read_after=enc;hx=s['p']['x'];hy=s['p']['y'];landed=[]
        if is_after:
            assert enc['total']==2 and enc['wave']==1 and enc['nextIn'] is not None
            for j in range(40):
                step(16)
                s=snap()
                if s['e']:
                    landed=page.evaluate("""()=>window.__ASHEN__.events().filter(e=>e.kind==='reinforcement').map(e=>[e.actorId,e.x,e.y])""");break
            assert landed==[[m['id'],m['x'],m['y']] for m in enc['arrivals']], (landed,enc)
            assert s['e'] and all(v['statuses']['entering']>0 for v in s['e'])
            shot('landed')
        path,more=fight()
        assert sorted(path['run']['slain']['path'])==[f'path/mob{x}' for x in range(6)],path['run']
        assert path['run']['earned']=={'xp':70,'runes':70,'sp':0,'drops':{'soot_token':1}}
        print(where.name,'path complete',path['t'],path['p']['hp'],flush=True)
        door('survey-approach',533);s,track=fight();print(where.name,'approach',s['t'],s['p']['hp'],flush=True)
        door('survey-landmark',448);s,track=fight();print(where.name,'landmark',s['t'],s['p']['hp'],flush=True)
        go(1420-328,408,12,9)
        assert snap()['inter']['id']=='survey-evidence',snap()['inter']
        press('KeyE',100);s=snap()
        assert s['run']['events']['survey-evidence']
        recalled=any('十二响交灯' in x for x in s['lore'])
        if is_after:assert recalled,s['lore']
        shot('evidence')
        page.keyboard.press('Escape');step(135)
        page.get_by_role('button',name='结束远征',exact=False).first.click()
        for _ in range(140):
            if snap()['scene']=='Results':break
            step(40);time.sleep(.008)
        page.locator('#returnTown').click()
        wait(None,'Town')
        go(345,438);press('KeyE',100)
        assert '璃灯' in page.locator('.dialogue-layout aside h2').inner_text()
        topic=page.locator('.topic-list').get_by_text('带回 · 送灯铜牌',exact=True)
        if is_after:assert topic.count()==1,topic.count()
        if topic.count():topic.click()
        speech=page.locator('.spoken').inner_text();shot('npc')
        if is_after:assert '十二响' in speech and '回家路' in speech
        assert not err and not bad,(err,bad)
        return {'before_save':read_before,'resume':read_after,'landed':landed,'hero':{'x':hx,'y':hy},
         'closest_to_hero':round(min(math.hypot(m['x']-hx,(m['y']-hy)*1.65) for m in marker),1),
         'ledger':path['run']['earned'],'evidence_saved':recalled,'npc':speech,'errors':err,'resources':bad}
    finally:ctx.close()

class QA(entry.GameRequestHandler):
    def __init__(self,*a,build,**kw):
        self.build=build
        super().__init__(*a,directory=root,**kw)
    def translate_path(self,path):
        original=Path(super().translate_path(path))
        try: rel=original.relative_to(root/'build')
        except ValueError:return str(original)
        return str(self.build/rel)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--mute-audio'])
    for i,build in enumerate(builds):
        here=out/('after' if i else 'before');here.mkdir(exist_ok=True)
        sv=entry.GameAssetServer(('127.0.0.1',0),functools.partial(QA,build=build))
        t=threading.Thread(target=sv.serve_forever,daemon=True);t.start()
        try:
            result=play(b,sv,here,bool(i));result['build']=next(build.glob('app/game-*.js')).name
            (here/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
            print(here.name,result,flush=True)
        finally:sv.shutdown();sv.server_close()
    b.close()
