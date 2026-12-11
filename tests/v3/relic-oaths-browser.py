"""Earn a relic with ordinary controls, temper it in town, switch/clear its oath and reload. No save fixture."""
import argparse, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--url',default='http://localhost:8080/')
ap.add_argument('--chromium',required=True)
ap.add_argument('--output',type=Path,required=True)
args=ap.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
read="""() => {
 const s=window.__ASHEN__.snapshot(), c=s.combat,st=s.campaign;
 return {scene:s.scene,room:st?.run?.room,route:st?.route,items:st?.gear?.items||[],materials:st?.gear?.materials,
   kills:st?.kills,gear:st?.gear,player:c?.player,enemies:c?.enemies.filter(x=>!x.dead),level:st?.level};
}"""

def adventure(page,out):
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(args.url,wait_until='networkidle')
    out['build']=page.locator('[data-running-build]').get_attribute('data-running-build')
    page.locator('#newGame').click()
    page.locator('[data-class=elementalist]').click()
    page.locator('[data-difficulty=explore]').click()
    page.locator('#beginJourney').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    page.keyboard.press('Tab');page.locator('#showDelves').click()
    page.locator('[data-mode=dungeon]').click();page.locator('#enterDelve').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()')+190)
    held=set()
    def keys(want):
        for key in held-want:page.keyboard.up(key)
        for key in want-held:page.keyboard.down(key)
        held.clear();held.update(want)
    for turn in range(480):
        s=page.evaluate(read)
        if s.get('items') and s['materials']['iron']>=2:break
        assert s['room']=='vault-1' and s['player']['hp']>0,s['scene']
        p=s['player'];enemies=s['enemies']
        if enemies:
            target=min(enemies,key=lambda e:abs(p['x']-e['x'])+1.7*abs(p['y']-e['y']))
            dx,dy=target['x']-p['x'],target['y']-p['y']
            want=set()
            if abs(dx)>210 or abs(dx)>22 and dx*p['dir']<0:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dy)>14:want.add('KeyS' if dy>0 else 'KeyW')
            keys(want)
            if abs(dx)<420 and abs(dy)<55:
                if not turn%7:page.keyboard.press('Space')
                elif not turn%3:page.keyboard.press(['KeyU','KeyI','KeyO','KeyP'][(turn//3)%4])
                else:page.keyboard.press('KeyJ')
        else:keys(set())
        page.clock.run_for(112)
    else:raise AssertionError('No earned relic within first room')
    keys(set());page.clock.resume()
    item=s['items'][0]['id'];out['earned']={'room':s['room'],'kills':s['kills'],'id':item,'materials':s['materials']}
    page.keyboard.press('Escape');page.get_by_role('button',name='结束远征 · 保留已获物品').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Results'")
    page.locator('#returnTown').click();page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    def open_gear():
        page.keyboard.press('KeyB');page.locator('.relic-open').click()
    def state():return page.evaluate(read)
    open_gear()
    choices=page.locator('[data-relic-oath]')
    assert choices.count()==2 and choices.first.is_disabled()
    page.get_by_role('button',name='装备',exact=True).click()
    page.get_by_role('button',name='强化至 +1',exact=True).click()
    before=state()['player']
    page.locator('[data-relic-oath=siphon]').click()
    siphon=state()
    assert siphon['gear']['oath']=={'id':item,'kind':'siphon'} and siphon['player']['maxHp']==before['maxHp']*88//100
    out['siphon']={k:siphon['player'][k] for k in ('hp','maxHp','maxStamina')}
    page.locator('[data-relic-oath=weave]').click()
    weave=state()
    assert weave['gear']['oath']=={'id':item,'kind':'weave'} and weave['player']['maxStamina']==before['maxStamina']*85//100
    assert weave['player']['hp']==siphon['player']['hp']
    out['weave']={k:weave['player'][k] for k in ('hp','maxHp','maxStamina')}
    panel=page.locator('.reliquary-oaths');panel.scroll_into_view_if_needed();panel.screenshot(path=args.output/'oaths.png')
    page.reload(wait_until='networkidle');page.locator('#continueGame').click();page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    open_gear()
    assert page.locator('[data-relic-oath=weave]').get_attribute('aria-pressed')=='true'
    out['reloaded']=state()['gear']['oath']
    page.get_by_role('button',name='卸下',exact=True).click()
    dormant=state();assert dormant['gear']['oath']==out['reloaded']
    assert dormant['player']['maxStamina']>=weave['player']['maxStamina']
    assert '休眠' in page.locator('.oath-status').inner_text()
    page.get_by_role('button',name='装备',exact=True).click()
    assert state()['player']['maxStamina']==weave['player']['maxStamina']
    page.locator('[data-clear-oath]').click();assert 'oath' not in state()['gear']
    out['before']={k:before[k] for k in ('hp','maxHp','maxStamina')}
    out['dormantAndReactivated']=True;out['cleared']=True;out['pageErrors']=errors
    assert not errors,errors
    assert page.evaluate("localStorage.getItem('ashen_oath_v2_vault')") is None

report={'input':'public UI and keyboard; clean isolated Chromium context; no save fixture'}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--enable-unsafe-swiftshader'])
        context=browser.new_context(viewport={'width':1400,'height':860})
        try:adventure(context.new_page(),report)
        finally:context.close();browser.close()
except BaseException as exc:
    report['failure']=str(exc);raise
finally:
    (args.output/'receipt.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
