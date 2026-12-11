"""Fresh campaign: real kills -> salvage -> retreat -> counteroffer -> hand-in -> second NPC -> reload."""
import argparse,functools,json,threading,time
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[2]
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--chromium',required=True);ap.add_argument('--build',required=True,type=Path);ap.add_argument('--output',required=True,type=Path);o=ap.parse_args()
b=o.build.resolve();out=o.output;out.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        rel=Path(super().translate_path(path)).relative_to(b);return str((R if rel.parts[:1]==('assets',) else b)/rel)
    def log_message(self,*_):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(b)));srv.handle_error=lambda *_:None;threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=o.chromium,args=['--use-angle=metal','--mute-audio'])
    pg=browser.new_page(viewport={'width':1280,'height':720});pg.set_default_timeout(5000)
    pg.clock.install();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_port}',wait_until='networkidle')
    pg.locator('#newGame').click();pg.locator('[data-class="swordsman"]').click();pg.locator('#beginJourney').click()
    pg.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
    pg.clock.pause_at(pg.evaluate('Date.now()')+120)
    def snap():
        return pg.evaluate('''()=>{const s=window.__ASHEN__.snapshot(),c=s.campaign,f=s.combat;return {scene:s.scene,route:c.route,
        dialog:s.panels.at(-1)?.subject,overlay:s.panels.at(-1)?.kind,notice:s.toast,action:f?.player.action,pose:f?.player.pose,z:f?.player.z,stagger:f?.player.stagger,t:f?.time,desk:s.interaction?.id,inv:c.inventory,quest:c.quests.q1,choice:c.flags['keepsake:sanctuary']??null,
        hp:f?.player.hp,maxHp:f?.player.maxHp,complete:f?.complete,x:f?.player.x,y:f?.player.y,dir:f?.player.dir,foes:f?.enemies.filter(a=>!a.dead).map(a=>[a.x,a.y]),kills:c.kills,earned:c.run?.earned.drops}}''')
    fast=True
    def advance(n):
        if fast:pg.clock.run_for(n)
        else:time.sleep(n/1000)
    def tap(k):pg.keyboard.press(k);advance(85)
    def wait_scene(scene):
        for i in range(160):
            value=snap()
            if value['scene']==scene and (scene=='Results' or value.get('x') is not None):return
            advance(75);time.sleep(.02)
        raise AssertionError((scene,snap(),errors))
    held=set()
    def hold(wanted):
        for k in held-wanted:pg.keyboard.up(k)
        for k in wanted-held:pg.keyboard.down(k)
        held.clear();held.update(wanted)
    def visit(npc,x,y):
        for _ in range(160):
            s=snap()
            if s['scene']!='Town' or s.get('x') is None:advance(85);continue
            if s.get('desk')==npc:break
            dx=x-s['x'];dy=y-s['y']
            hold(({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>12 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>9 else set()))
            advance(83)
        hold(set());advance(35);tap('KeyE');assert snap().get('dialog')==npc,(npc,snap())
    assert not snap()['inv'].get('soot_token')
    visit('keeper',344,438)
    pg.locator('[data-accept=q1]').click();advance(65);assert snap()['quest']=='active'
    # No material means a clue, never a payment action.
    assert pg.locator('.keepsake-desk.empty').count()==1 and not pg.locator('[data-keepsake-offer]').count()
    tap('Escape');tap('Tab');pg.locator('[data-dungeon=rootcourt]').click();pg.locator('#enterDungeon').click();advance(680)
    wait_scene('Dungeon')
    for tick in range(280):
        s=snap()
        if s['inv'].get('soot_token',0)>0:break
        if not s['foes']:advance(75);continue
        dx,dy=min(((x-s['x'],y-s['y']) for x,y in s['foes']),key=lambda p:abs(p[0])+1.4*abs(p[1]))
        hold(({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>65 or dx*s['dir'] < -3 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>13 else set()))
        if abs(dx)<135 and abs(dy)<44:
            if tick%19==1:pg.keyboard.press('KeyU')
            elif tick%21==3:pg.keyboard.press('KeyI')
            elif tick%2==0:pg.keyboard.press('KeyJ')
        advance(78)
    hold(set());loot=snap();assert loot['earned'].get('soot_token') and loot['kills']>=2,loot
    tap('Escape');pg.get_by_role('button',name='结束远征 · 保留已获物品').click();advance(400)
    route=pg.locator('[data-keepsake-return=sanctuary]');assert route.is_visible()
    hint=route.inner_text();assert '璃灯' in hint and '阿兰' in hint
    pg.screenshot(path=str(out/'01-return.jpg'),type='jpeg',quality=77)
    wait_scene('Results')
    advance(150);pg.locator('#returnTown').click();wait_scene('Town');visit('keeper',344,438)
    offer=pg.locator('[data-keepsake=sanctuary]');assert '长息叶 ×3' in offer.inner_text() and '凝烬药 ×2' in offer.inner_text()
    before=snap();pg.locator('[data-keepsake-offer=keeper]').click();offer.get_by_role('button',name='再想想').click()
    assert snap()['inv']==before['inv'] and snap()['choice'] is None
    pg.locator('[data-keepsake-offer=keeper]').click();pg.screenshot(path=str(out/'02-offer.jpg'),type='jpeg',quality=82)
    pg.locator('[data-keepsake-confirm=keeper]').click();advance(120)
    after=snap();assert after['choice']=='keeper' and before['inv']['soot_token']-after['inv']['soot_token']==1
    assert after['inv']['ember_vial']-before['inv'].get('ember_vial',0)==2 and before['quest']==after['quest']=='active'
    assert not pg.locator('[data-keepsake-offer]').count()
    tap('Escape');visit('wanderer',1440,490)
    reaction=pg.locator('[data-keepsake-settled=keeper]').inner_text()
    assert '盏灯' in reaction and not pg.locator('[data-keepsake-offer]').count()
    pg.screenshot(path=str(out/'03-other-npc.jpg'),type='jpeg',quality=77)
    tap('Escape');advance(120)
    pg.clock.resume();pg.reload(wait_until='networkidle');pg.locator('#continueGame').click(timeout=18000)
    pg.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town' && !!window.__ASHEN__.snapshot().combat?.player")
    saved=snap()
    positive=lambda inv:{k:v for k,v in inv.items() if v>0}
    assert saved['choice']==after['choice'] and positive(saved['inv'])==positive(after['inv']) and saved['quest']=='active',(after,saved)
    # Exercise the actual reward, not just its inventory counter: take a hit,
    # clear the first encounter, then use a delivered vial from the normal bag.
    fast=False;tap('Tab')
    pg.locator('[data-dungeon=rootcourt]').click();pg.locator('#enterDungeon').click();wait_scene('Dungeon')
    for i in range(180):
        st=snap()
        if st['hp']<st['maxHp']*.87:break
        advance(85)
    assert snap()['hp']<snap()['maxHp'],snap()
    for i in range(470):
        st=snap()
        if st['complete']:break
        if not st['foes']:advance(85);continue
        dx,dy=min(((x-st['x'],y-st['y']) for x,y in st['foes']),key=lambda q:abs(q[0])+1.4*abs(q[1]))
        hold(({'KeyD' if dx>0 else 'KeyA'} if abs(dx)>65 or dx*st['dir'] < -3 else set())|({'KeyS' if dy>0 else 'KeyW'} if abs(dy)>12 else set()))
        if abs(dx)<143 and abs(dy)<44:
            if i%21==2:pg.keyboard.press('KeyU')
            elif i%22==1:pg.keyboard.press('KeyI')
            elif i%2==0:pg.keyboard.press('KeyJ')
        advance(85)
    hold(set())
    for _ in range(120):
        safe=snap()
        if not safe.get('action') and not safe.get('stagger') and not safe.get('z') and not safe.get('overlay'):break
        advance(75)
    safe=snap()
    assert safe['complete'] and safe['hp']>0 and safe['hp']<safe['maxHp'],safe
    tap('KeyB');pg.locator('[data-use=ember_vial]').click();advance(180)
    post=snap();tap('Escape');advance(150);used=snap()
    assert used['hp']>safe['hp'] and used['inv']['ember_vial']==safe['inv']['ember_vial']-1,(safe,post,used)
    assert not errors,errors
    report={'newGame':True,'nativeKeys':True,'readOnlyProbe':True,'salvageSource':'rootcourt/path','kills':loot['kills'],'actualDrop':loot['earned'],
      'returnReceipt':hint,'uncommittedChoiceDidNotSpend':True,'inventoryDelta':{'soot_token':-1,'ember_vial':2},'winner':after['choice'],
      'otherNpcReaction':reaction,'secondNpcCouldNotClaim':True,'persistedAcrossReload':True,'q1AfterReload':saved['quest'],'nextExpedition':{'clear':safe['complete'],'beforeHeal':safe['hp'],'afterHeal':used['hp'],'maxHp':used['maxHp'],'vialsLeft':used['inv']['ember_vial']},'pageErrors':errors}
    (out/'native.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False))
    browser.close()
srv.shutdown()
