"""Play a fresh or restored journey using the installed game's normal interface.

Accepts a published Sites URL or the local start.py production URL. Does not
touch a browser profile, inject a save through JS, or call a game command
through the read-only diagnostic. Screenshots stay in the caller's output dir.
"""
import argparse
import io
import json
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
JOBS = {
    'swordsman': ('swordsman', 'ground_1', 'cinder_slash', 'cut', None),
    'mage': ('mage', 'mage_spark', 'cinder_bolt', 'bolt', 'fire'),
    'paladin': ('swordsman', 'paladin_normal_1', 'paladin_rise', 'cut', None),
    'assassin': ('swordsman', 'assassin_normal_1', 'assassin_rise', 'cut', None),
    'guardian': ('swordsman', 'guardian_normal_1', 'guardian_crush', 'shield-drive', None),
    'priest': ('swordsman', 'priest_normal_1', 'priest_quake', 'wheel', None),
    'elementalist': ('mage', 'elementalist_normal_1', 'elementalist_orb', 'orb', 'fire'),
}


def sample(page):
    return page.evaluate("""() => {
      const d=window.__ASHEN__, s=d?.snapshot(), c=s?.combat, p=c?.player, v=s?.campaign;
      return {scene:s?.scene, screen:s?.screen, interaction:s?.interaction?.id, panels:s?.panels,
        time:c?.time, player:p&&{x:p.x,y:p.y,hp:p.hp,action:p.action?.id,mana:p.mana},
        route:v?.route, job:v?.profession??v?.classId, base:v?.classId,
        quest:v?.quests.q1, room:v?.run?.room, build:document.querySelector('script[type=module]')?.src?.split('/').pop(),
        foes:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.uid,x:e.x,y:e.y,hp:e.hp})),
        error:document.querySelector('.fatal-message')?.innerText};
    }""")


def assert_rendered(page, output, view):
    # A visible DOM HUD or a simulation snapshot alone can still hide a black canvas.
    canvas = page.locator('#phaser-game canvas')
    raw = canvas.screenshot(timeout=10000)
    img = Image.open(io.BytesIO(raw)).convert('L')
    w, h = img.size
    arena = img.crop((int(w*.18), int(h*.20), int(w*.81), int(h*.72)))
    std = ImageStat.Stat(arena).stddev[0]
    colors = len(set(arena.resize((64, 36)).tobytes()))
    if std < 13 or colors < 36:
        (output/(view+'-black.png')).write_bytes(raw)
        raise AssertionError((view, 'rendered arena nearly monochrome', std, colors, sample(page)))
    return {'luminanceDeviation':round(std,1),'sampledTones':colors}


def scene(page, where, combat=True):
    page.wait_for_function("""([name,combat])=>{
        const s=window.__ASHEN__?.snapshot();
        return s?.scene===name&&(!combat||s.combat?.player&&s.combat.time>.08)&&!document.querySelector('.fatal-message');
    }""", arg=[where,combat])
    return sample(page)


def pause_clock(page):
    page.clock.pause_at((page.evaluate('Date.now()')+100)/1000)


def walk(page, target, limit=60):
    key=page.keyboard
    held=set()
    try:
        for _ in range(limit):
            s=sample(page)
            p=s['player']
            x,y=target(s)
            dx,dy=x-p['x'],y-p['y']
            want=set()
            if abs(dx)>7:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dy)>6:want.add('KeyS' if dy>0 else 'KeyW')
            if not want:break
            for k in held-want:key.up(k)
            for k in want-held:key.down(k)
            held=want
            page.clock.run_for(20)
    finally:
        for k in held:key.up(k)


def main_art(page, index, touch):
    if touch:page.locator(f'.touch-controls [data-combat-slot="{index}"]').tap()
    else:page.keyboard.press(['KeyU','KeyI','KeyO','KeyP'][index])


def fight_probe(page, output, job, touch):
    base,normal,slot0,kind,element=JOBS[job]
    # Take the first fight rather than testing a dummy. Feet are read to avoid
    # sending a fixed move into an empty lane when a different job runs faster.
    pause_clock(page)
    if touch:
        page.get_by_role('button',name='→',exact=True).tap()
    else:
        def target(s):
            p=s['player']
            m=min(s['foes'],key=lambda e:abs(e['x']-p['x'])+1.5*abs(e['y']-p['y']))
            return (m['x']-min(76,abs(m['x']-p['x'])) if m['x']>p['x'] else m['x']+75,m['y'])
        walk(page,target,30)
    assert sample(page)['player']['hp']>0
    if touch:page.get_by_role('button',name='轻击 / 按住蓄力',exact=True).tap()
    else:
        page.keyboard.down('KeyJ')
        page.clock.run_for(40)
        page.keyboard.up('KeyJ')
    page.clock.run_for(125 if touch else 85)
    pose=page.evaluate("""()=>window.__ASHEN__.art().find(a=>a.uid==='player')?.sprite??null""")
    page.screenshot(path=output/'light.jpg',type='jpeg',quality=76)
    page.clock.run_for(365)
    main_art(page,0,touch)
    page.clock.run_for(115)
    page.screenshot(path=output/'skill.jpg',type='jpeg',quality=76)
    page.clock.run_for(900)
    trace=page.evaluate("""() => window.__ASHEN__.events().filter(e=>e.actorId==='player'&&
        ['action','projectile','zone','hit'].includes(e.type)).map(e=>
        ({type:e.type,id:e.moveId,kind:e.kind,phase:e.phase,element:e.element,actorClass:e.actorClass,target:e.targetId,hasBlade:!!e.bladeSweep}))""")
    assert all(e.get('actorClass')==base for e in trace),(job,'foreign base actorClass',trace)
    assert any(e['id']==normal and e['type']=='action' for e in trace),(job,normal,trace)
    assert any(e['id']==slot0 and e['type']=='action' for e in trace),(job,slot0,trace)
    normal_rows=[e for e in trace if e['id']==normal]
    assert any(e.get('kind')==kind and e['phase']=='strike' for e in normal_rows),(job,kind,trace)
    if base=='mage':
        assert any(e['type']=='projectile' and e.get('element')==element for e in normal_rows),(job,trace)
        assert not any(e['hasBlade'] or e.get('element')=='sword' for e in normal_rows),(job,trace)
    page.clock.resume()
    return {'normal':normal,'normalExpectedKind':kind,'slot0':slot0,'sprite':None if not pose else [pose['texture'],pose['frame']], 'trace':trace}


def new_context(browser,url,output,touch):
    context=browser.new_context(viewport={'width':390,'height':844} if touch else {'width':1280,'height':720},
       has_touch=touch,is_mobile=touch)
    page=context.new_page()
    page.set_default_timeout(28000)
    errors=[]; aborted=[]
    origin=urlparse(url).netloc
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append([r.status,urlparse(r.url).path])
        if r.status>=400 and urlparse(r.url).netloc==origin and urlparse(r.url).path.startswith(('/assets/','/app/')) else None)
    def failed(r):
        if urlparse(r.url).netloc==origin and urlparse(r.url).path.startswith(('/assets/','/app/')):
            (aborted if r.failure=='net::ERR_ABORTED' else errors).append([urlparse(r.url).path,r.failure])
    page.on('requestfailed',failed)
    page.clock.install()
    page.goto(url,wait_until='domcontentloaded')
    page.locator('#newGame').wait_for()
    output.mkdir(parents=True,exist_ok=True)
    return context,page,errors,aborted


def activate(page,sel,touch=False):
    target=page.locator(sel) if isinstance(sel,str) else sel
    if touch:target.tap()
    else:target.click()


def fresh(browser,url,out,job,touch):
    context,page,errors,aborted=new_context(browser,url,out,touch)
    try:
        assert page.locator('#continueGame').is_disabled()
        activate(page,'#newGame',touch)
        page.get_by_role('heading',name='以何种力量，走过长夜？').wait_for()
        assert page.locator('.muster-card[data-class]').count()==7
        # This checks the exact first click independently of starting the new save.
        page.locator('[data-path-profile="elementalist"]').wait_for()
        activate(page,f'[data-class="{job}"]',touch)
        assert page.locator(f'[data-class="{job}"]').get_attribute('aria-pressed')=='true'
        page.locator(f'[data-path-profile="{job}"]').wait_for()
        activate(page,'#beginJourney',touch)
        town=scene(page,'Town'); assert town['job']==job and town['route']=='town',town
        assert town['base']==JOBS[job][0],town
        town_picture=assert_rendered(page,out,'town')
        # Observe the actual quest host and start button. No synthetic save/route.
        page.wait_for_function("window.__ASHEN__.snapshot().interaction?.id==='keeper'")
        if touch:activate(page,page.get_by_role('button',name='交互',exact=True),True)
        else:page.keyboard.press('KeyE')
        activate(page,'[data-accept=q1]',touch)
        assert sample(page)['quest']=='active'
        if touch:
            close=page.locator('.modal-heading button').last
            activate(page,close,True)
            activate(page,page.get_by_role('button',name='舆图',exact=True),True)
        else:
            page.keyboard.press('Escape')
            page.keyboard.press('Tab')
        scene(page,'WorldMap',False)
        activate(page,'[data-dungeon=rootcourt]',touch)
        activate(page,'#enterDungeon',touch)
        dungeon=scene(page,'Dungeon')
        assert dungeon['room']=='path' and dungeon['job']==job and len(dungeon['foes'])==3,dungeon
        dungeon_picture=assert_rendered(page,out,'first-room')
        moves=fight_probe(page,out,job,touch)
        assert not errors,errors
        return {'build':town['build'],'town':town_picture,'firstRoom':dungeon_picture,
          'combat':moves,'errors':errors,'navigationAborts':aborted}
    except Exception:
        (out/'failure.json').write_text(json.dumps({'sample':sample(page),'errors':errors},ensure_ascii=False,indent=2))
        page.screenshot(path=out/'failure.jpg',type='jpeg',quality=76)
        raise
    finally:context.close()


def old_save(browser,url,out):
    context,page,errors,aborted=new_context(browser,url,out,False)
    try:
        raw=ROOT/'tests/v2/fixtures/first-rootcourt-path-entry.raw.json'
        page.get_by_label('导入备份').set_input_files(raw)
        imported=scene(page,'Dungeon')
        assert imported['room']=='path' and imported['job']=='swordsman' and imported['quest']=='active',imported
        # This archive predates the expanded opening: the original two enemies stay two.
        assert len(imported['foes'])==2,imported
        arena=assert_rendered(page,out,'archive-room')
        page.reload(wait_until='domcontentloaded')
        page.locator('#continueGame').wait_for()
        assert page.locator('#continueGame').is_enabled()
        page.locator('#newGame').click()
        assert '替换当前正式档' in page.locator('#muster-save-note').inner_text()
        page.get_by_role('button',name='返回',exact=True).click()
        page.locator('#continueGame').click()
        again=scene(page,'Dungeon')
        assert again['room']==imported['room'] and [e['id'] for e in again['foes']]==[e['id'] for e in imported['foes']],again
        assert not errors,errors
        return {'build':imported['build'],'canvas':arena,'before':[e['id'] for e in imported['foes']],
          'after':[e['id'] for e in again['foes']],'errors':errors,'navigationAborts':aborted}
    finally:context.close()



def slow_entry(browser,url,out):
    """Once the user confirms, keep actual actor requests pending, then let them load."""
    context,page,errors,aborted=new_context(browser,url,out,False)
    held=[]
    gate=True
    patterns=['**/assets/sprites_v3/packed/hero_sword/**','**/assets/sprites_v2/hero_sword/trim-v1/**']
    def hold(route):
        if gate:held.append(route)
        else:route.continue_()
    try:
        page.locator('#newGame').click()
        page.locator('[data-class=swordsman]').click()
        for path in patterns:page.route(path,hold)
        page.locator('#beginJourney').click()
        for _ in range(20):
            if held:break
            # Pump CDP while waiting for real requests the loader actually issued.
            page.wait_for_timeout(50)
        assert held,'no required actor request reached the browser'
        page.wait_for_timeout(800)
        pending_at=sample(page)
        transfer=page.locator('[data-scene-transfer]')
        readable=transfer.count()==1 and transfer.get_by_role('status').is_visible() and transfer.get_by_role('progressbar').is_visible()
        # Loading or error recovery must be readable even if Phaser has
        # already cleared the old scene and the remote images are still gated.
        visible=page.locator('body').inner_text().strip()
        page.screenshot(path=out/'while-waiting.jpg',type='jpeg',quality=76)
        delayed=[urlparse(r.request.url).path for r in held]
        gate=False
        for r in held:r.continue_()
        arrived=scene(page,'Town')
        painted=assert_rendered(page,out,'slow-town')
        assert not pending_at.get('error') and not errors,(pending_at,errors)
        assert readable and '守火庭' in visible, ('While loading: no visible transition status/progress',pending_at,visible)
        assert arrived['job']=='swordsman' and arrived['route']=='town',arrived
        return {'build':arrived['build'],'pendingScene':pending_at['scene'],'requestsHeld':len(delayed),
                'whileWaiting':visible[:120],'painted':painted,'errors':errors,'navigationAborts':aborted}
    finally:context.close()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--url',required=True)
    p.add_argument('--chromium',required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--jobs',nargs='*',choices=list(JOBS),default=list(JOBS))
    p.add_argument('--include-touch',action='store_true')
    p.add_argument('--include-old-save',action='store_true')
    p.add_argument('--include-slow-entry',action='store_true')
    args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    report={};bad=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,headless=True)
        cases=[(job,lambda job=job:fresh(browser,args.url,args.out/job,job,False)) for job in args.jobs]
        if args.include_touch:cases.append(('touch',lambda:fresh(browser,args.url,args.out/'touch','mage',True)))
        if args.include_slow_entry:cases.append(('slow-entry',lambda:slow_entry(browser,args.url,args.out/'slow-entry')))
        if args.include_old_save:cases.append(('archive',lambda:old_save(browser,args.url,args.out/'archive')))
        for label,probe in cases:
            try:
                report[label]=probe()
                print(label,'OK',json.dumps(report[label],ensure_ascii=False),flush=True)
            except Exception as e:
                bad.append(label)
                report[label]={'failed':str(e)}
                print(label,'FAIL',str(e),flush=True)
            (args.out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
        browser.close()
    if bad:raise SystemExit('Failed cases: '+', '.join(bad))


if __name__=='__main__':
    main()
