"""Read the daily card and earn the endless carrier's loan by playing from an empty browser profile."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--chromium',required=True);ap.add_argument('--url',default='http://localhost:8080/')
ap.add_argument('--out',type=Path,required=True);args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
log={'waves':[],'statuses':[],'pageErrors':[],'httpErrors':[]}
read="""()=>{const s=window.__ASHEN__.snapshot(),c=s.combat,r=s.campaign?.run;
 return {room:r?.room,scene:s.scene,p:c?.player,goal:document.querySelector('[data-endless-edict]')?.dataset.endlessEdict,
 loan:document.querySelector('[data-edict-gift]')?.dataset.edictGift,
 enemies:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.uid,type:e.definitionId,elite:e.elite,x:e.x,y:e.y,hp:e.hp,attack:e.action,
 execute:e.statuses.bossCollapse})),door:s.interaction?.kind==='door'&&s.interaction.open}
}"""
def run(browser):
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page()
    page.on('pageerror',lambda e:log['pageErrors'].append(str(e)))
    page.on('response',lambda r:log['httpErrors'].append([r.status,r.url]) if r.status>=400 else None)
    page.goto(args.url,wait_until='networkidle')
    log['build']=page.locator('[data-running-build]').get_attribute('data-running-build')
    assert page.evaluate('localStorage.length')==0
    page.locator('#newGame').click();page.locator('[data-class=elementalist]').click()
    page.locator('[data-difficulty=explore]').click();page.locator('#beginJourney').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    page.keyboard.press('Tab');page.locator('#showDelves').click()
    page.locator('[data-mode=daily]').click()
    assert page.locator('#delve-difficulty').is_disabled() and page.locator('#delve-difficulty').input_value()=='standard'
    log['dailyRoute']=page.locator('[aria-label=今日路线]').inner_text()
    log['dailyBrief']=page.locator('.delve-map .dungeon-scroll').inner_text()
    assert len(log['dailyRoute'].split(' › '))==7 and '每点受伤' in log['dailyBrief']
    page.evaluate("async()=>{const image=new Image;image.src='./assets/vault/ui/daily.webp';await image.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}")
    page.screenshot(path=args.out/'daily-card.jpg',type='jpeg',quality=81)
    page.locator('[data-mode=endless]').click();log['endlessBrief']=page.locator('.delve-map .dungeon-scroll').inner_text()
    assert '留到最后' in log['endlessBrief'] and not page.locator('#delve-difficulty').is_disabled()
    page.locator('#enterDelve').click();page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    page.clock.install();page.clock.pause_at(page.evaluate('Date.now()')+150)
    held=set()
    def keys(wanted):
        for key in held-wanted:page.keyboard.up(key)
        for key in wanted-held:page.keyboard.down(key)
        held.clear();held.update(wanted)
    slots=[('KeyU','elementalist_orb'),('KeyI','elementalist_spike'),('KeyO','elementalist_thunder'),('KeyP','elementalist_well')]
    skill=light=dodge=-60;wave=None;last=None;focus=None;wave3frames=0;saw_loan=False
    for i in range(2650):
        s=page.evaluate(read)
        if s['scene']=='Results' or (s.get('p') and s['p']['hp']<=0):raise AssertionError(('Defeated',s['room']))
        if s['scene']!='Dungeon' or not s.get('p'):
            keys(set());page.clock.run_for(83);continue
        p=s['p'];enemies=s['enemies'];where=s['room']
        if where!=wave:
            wave=where;log['waves'].append([wave,round(p['hp']),len(enemies)]);print(log['waves'][-1],flush=True)
        if where=='wave-3':
            wave3frames+=1
            if not log.get('fights') or len(enemies)!=len(log['fights'][-1]['enemies']):
                log.setdefault('fights',[]).append({'step':i,'enemies':[[e['id'],e.get('type'),round(e['hp']),round(e['x']),round(e['y'])] for e in enemies]})
            if s.get('goal') and s['goal']!=last:
                last=s['goal'];log['statuses'].append(last);print('goal',last,flush=True)
            if wave3frames==16 and any(e.get('elite') for e in enemies):
                log['cueClear']=page.locator('[data-endless-edict]').evaluate('(el)=>{const r=el.getBoundingClientRect();return [...document.querySelectorAll(".encounter-hud,.blood-moon-hud,.vault-draft")].map(o=>{const b=o.getBoundingClientRect();return {item:o.className,overlap:Math.min(b.right,r.right)>Math.max(b.left,r.left)&&Math.min(b.bottom,r.bottom)>Math.max(b.top,r.top)}})}')
                assert all(not v['overlap'] for v in log['cueClear']),log['cueClear']
                page.screenshot(path=args.out/'hunt.jpg',type='jpeg',quality=82)
            if not enemies and last in ('strike','watch') and not (args.out/'earned.jpg').exists():
                page.screenshot(path=args.out/'earned.jpg',type='jpeg',quality=82)
        if where=='wave-4' and s.get('loan') and not saw_loan:
            saw_loan=True;log['actualGift']=s['loan']
            page.screenshot(path=args.out/'borrowed.jpg',type='jpeg',quality=82)
        if where=='wave-5':
            assert saw_loan and not s.get('loan') and last in ('strike','watch'),(log['statuses'],s.get('loan'))
            log['expiredOn']=where
            assert not page.evaluate("localStorage.getItem('ashen_oath_v2_vault')")
            assert not log['pageErrors'] and not log['httpErrors'],log
            ctx.close();return
        if enemies:
            rivals=[e for e in enemies if not e.get('elite') and ('/mob' in e['id'] or '/reserve' in e['id'])] if where=='wave-3' else []
            choices=rivals or enemies
            carrier=next((e for e in enemies if e.get('elite')),None)
            deliberate=carrier and rivals and len(rivals)<=5
            target=next((e for e in choices if e['id']==focus and abs(e['x']-p['x'])<450),None)
            target=target or min(choices,key=lambda e:abs(e['x']-p['x'])+1.7*abs(e['y']-p['y']))
            if deliberate:
                target=max(rivals,key=lambda e:abs(e['x']-carrier['x'])+1.3*abs(e['y']-carrier['y'])-.15*abs(p['x']-e['x']))
            focus=target['id'];dx=target['x']-p['x'];dy=target['y']-p['y'];execute=(target.get('execute') or 0)>.3
            danger=any(e['attack'] and e['attack']['phase']=='startup' and 0<e['attack']['startup']-e['attack']['elapsed']<.11 and abs(e['x']-p['x'])<(445 if e['attack']['kind'] in ('charge','slam','bolt') else 260) and abs(e['y']-p['y'])<85 for e in enemies)
            want=set()
            if abs(dx)>(72 if execute else 255) or abs(dx)>18 and dx*p['dir']<0:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dy)>13:want.add('KeyS' if dy>0 else 'KeyW')
            if not execute and danger and abs(dx)<150:want={'KeyA' if dx>0 else 'KeyD','KeyS' if p['y']<471 else 'KeyW'}
            if deliberate:
                # Walk through the frontline before firing. A shield standing between the hero
                # and a chosen backliner will otherwise catch the bolts intended for that backliner.
                toward=1 if target['x']>=carrier['x'] else -1
                perch=target['x']-toward*55
                want=set()
                if abs(p['x']-perch)>22:want.add('KeyD' if perch>p['x'] else 'KeyA')
                elif p['dir']*dx<0:want.add('KeyD' if dx>0 else 'KeyA')
                if abs(dy)>16:want.add('KeyS' if dy>0 else 'KeyW')
            keys(want)
            ready=not p['stagger'] and not p['statuses'].get('down') and not p['statuses'].get('stand')
            if p['hp']<p['maxHp']*.62 and p['flasks'] and not p['cooldowns'].get('heal') and not p['action'] and ready:page.keyboard.press('KeyQ')
            elif danger and ready and i-dodge>9 and not execute:page.keyboard.press('ShiftLeft');dodge=i
            elif abs(dx)<490 and abs(dy)<51 and (not deliberate or abs(dx)<120 and abs(dy)<32 and dx*p['dir']>0 and (p['x']-carrier['x'])*toward>-10):
                if execute and abs(dx)<119 and abs(dy)<28:page.keyboard.press('KeyJ')
                elif i-skill>=5:
                    key=next((k for k,name in slots if not p['cooldowns'].get(name)),None)
                    if where=='wave-3' and rivals and len(rivals)<=5:key=None
                    if not p['action'] and not p['cooldowns'].get('elementalist_awakening') and len(enemies)>=3 and (where!='wave-3' or len(rivals)>5):key='KeyG'
                    if key:page.keyboard.press(key);skill=i
                    elif i-light>=2:page.keyboard.press('KeyJ');light=i
                elif i-light>=2:page.keyboard.press('KeyJ');light=i
        else:
            keys(({'KeyD'} if p['x']<1452 else set())|({'KeyW' if p['y']>448 else 'KeyS'} if abs(p['y']-448)>13 else set()))
            if s['door']:keys(set());page.keyboard.press('KeyE')
        page.clock.run_for(83)
    raise AssertionError(('Could not confirm expiry',log))
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
        log['chrome']=browser.version;run(browser);browser.close()
finally:
    (args.out/'browser.json').write_text(json.dumps(log,indent=2,ensure_ascii=False))
