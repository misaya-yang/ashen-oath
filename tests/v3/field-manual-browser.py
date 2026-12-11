"""Real title, loadout and input proof in a fresh local browser; never touches default saves.
Start production previews on separate loopback ports. Pass --before for comparative evidence.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

JOBS = ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']


def open_page(browser,url,w=1280,h=720,touch=False):
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,service_workers='block',device_scale_factor=1)
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    p.goto(url,wait_until='domcontentloaded')
    p.locator('#quickVault').wait_for(timeout=90000)
    assert p.locator('#continueGame').is_disabled()
    return ctx,p,errors


def rects(p,selector):
    return p.locator(selector).evaluate_all("""els=>els.map(e=>{const b=e.getBoundingClientRect();return {
    text:e.innerText.trim(),x:b.x,y:b.y,w:b.width,h:b.height}}).filter(b=>b.w&&b.h)""")


def screenshot(p,out,name):
    p.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=86,animations='disabled')


def observe(p,fn):
    p.wait_for_function(fn,timeout=25000)


def desktop(browser,url,out,before):
    note={}
    # Use the quick vault: clicking a class, pressing the displayed skills and dodging
    # go all the way through the ordinary, unmodified game path.
    for job in (['priest'] if before else JOBS):
        ctx,p,errors=open_page(browser,url)
        p.locator('#quickVault').click();p.locator('[data-class='+job+']').click()
        arts=[]
        if not before:
            assert p.locator('[data-path-profile='+job+']').count()==1
            assert len(rects(p,'[data-class]'))==7
            for a in p.locator('[data-starting-art]').all():
                arts.append((a.get_attribute('data-starting-art'),a.locator('kbd').inner_text()))
            assert len(arts)==2
        if job=='priest':
            screenshot(p,out,('before' if before else 'after')+'-muster')
        p.locator('#beginVault').click()
        observe(p,"window.__ASHEN__?.snapshot().scene==='Dungeon' && !window.__ASHEN__.snapshot().paused")
        if not before:
            for art,key in arts:
                button=p.locator('[data-combat-skill="'+art+'"]:visible')
                assert button.count()==1 and button.locator('kbd').inner_text()==key,(job,art,key)
            # A freshly created run's launch animation must release control first.
            p.wait_for_timeout(550)
            key=arts[0][1]
            p.keyboard.press(key)
            observe(p,"window.__ASHEN__.events().some(e=>e.actorId==='player'&&e.phase==='start'&&e.moveId==="+json.dumps(arts[0][0])+")")
            if job=='priest':
                p.wait_for_timeout(950)
                p.keyboard.press('ShiftLeft')
                observe(p,"window.__ASHEN__.events().some(e=>e.moveId==='dodge'&&e.phase==='start')")
                screenshot(p,out,'after-combat')
        else:
            screenshot(p,out,'before-combat')
        assert not errors,(job,errors)
        note[job]={'advertisedAndEquipped':arts,'screens':job=='priest','errors':errors}
        print('desktop', 'before' if before else 'after',job,flush=True)
        ctx.close()
    return note


def mobile(browser,url,out,w,h,before):
    ctx,p,errors=open_page(browser,url,w,h,True)
    p.locator('#quickVault').tap();p.locator('[data-class=guardian]').tap()
    bounds=rects(p,'[data-class]')
    if not before:
        assert len(bounds)==7 and all(b['h']>=44 and b['w']>=44 for b in bounds), bounds
        assert p.locator('body > .title-native').count()==1
        assert p.locator('[data-starting-art] kbd').count()==0
        launch=rects(p,'#beginVault')[0]
        assert launch['y']>=0 and launch['y']+launch['h']<=h+.5,launch
    p.locator('.muster-scroll').evaluate('e=>e.scrollTop=0') if not before else None
    screenshot(p,out,f"{'before' if before else 'after'}-picker-{w}x{h}")
    p.locator('#beginVault').tap()
    observe(p,"window.__ASHEN__?.snapshot().scene==='Dungeon' && !window.__ASHEN__.snapshot().paused")
    slots=p.locator('.touch-hotbar [data-combat-slot]')
    skills=slots.evaluate_all("es=>es.map(e=>({id:e.dataset.combatSkill,text:e.querySelector('.touch-art-label')?.textContent||null}))")
    if not before:
        assert len(skills)>=5 and all(x['text'] for x in skills),skills
        assert not p.locator('.touch-hotbar [data-combat-slot] kbd:visible').count()
        assert p.get_by_role('button',name='闪避',exact=True).count()==1
        b=rects(p,'.touch-controls button')
        assert all(r['w']>=43.9 and r['h']>=43.9 and r['x']>=-.1 and r['x']+r['w']<=w+.1 and r['y']>=-.1 and r['y']+r['h']<=h+.1 for r in b),b
        for i,r in enumerate(b):
            for n in b[i+1:]:
                assert min(r['x']+r['w'],n['x']+n['w'])-max(r['x'],n['x'])<=.5 or min(r['y']+r['h'],n['y']+n['h'])-max(r['y'],n['y'])<=.5,(r,n)
        p.wait_for_timeout(600)
        p.get_by_role('button',name='闪避',exact=True).tap()
        observe(p,"window.__ASHEN__.events().some(e=>e.actorId==='player'&&e.moveId==='dodge'&&e.phase==='start')")
        p.wait_for_timeout(450)
        p.locator('.touch-hotbar [data-combat-slot="1"]').tap()
        observe(p,"window.__ASHEN__.events().some(e=>e.actorId==='player'&&e.moveId==='guardian_wall'&&e.phase==='start')")
    screenshot(p,out,f"{'before' if before else 'after'}-controls-{w}x{h}")
    if not before:
        p.get_by_role('button',name='打开招式手册').tap()
        dlg=p.get_by_role('dialog',name='职业招式')
        assert p.locator('body > .native-skillbook').count()==1
        assert p.evaluate('window.__ASHEN__.snapshot().paused')
        assert dlg.locator('[data-art]').count()==8
        assert dlg.evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        dlg.locator('[data-art=guardian_boomerang]').tap()
        dlg.locator('[data-bind-slot="0"]').tap()
        screenshot(p,out,f'after-book-{w}x{h}')
        dlg.get_by_role('button',name='关闭面板').tap()
        observe(p,"!window.__ASHEN__.snapshot().paused")
        assert p.locator('.touch-hotbar [data-combat-slot="0"]').get_attribute('data-combat-skill')=='guardian_boomerang'
    assert not errors,errors
    ctx.close()
    return {'reboundToSlot0':'guardian_boomerang' if not before else None,'minPathHeight':min(b['h'] for b in bounds),'minPathWidth':min(b['w'] for b in bounds),'slots':skills,'errors':errors}


def remap(browser,url):
    ctx,p,errors=open_page(browser,url)
    p.locator('#newGame').click()
    observe(p,"document.activeElement?.getAttribute('data-class')==='elementalist'")
    p.keyboard.press('Escape')
    observe(p,"document.activeElement?.id==='newGame'")
    p.get_by_role('button',name='进入演武场').click()
    observe(p,"document.activeElement?.getAttribute('data-practice-class')==='swordsman'")
    p.keyboard.press('Escape')
    observe(p,"document.activeElement?.id==='practiceGame'")
    p.get_by_role('button',name='进入演武场').click()
    p.locator('[data-practice-class=swordsman]').click()
    observe(p,"window.__ASHEN__?.snapshot().scene==='Training'&&!window.__ASHEN__.snapshot().paused")
    p.keyboard.press('Escape')
    p.locator('.keyboard-settings summary').click()
    for label,key in [('闪避','v'),('技能 1','h')]:
        p.locator('.keyboard-settings').get_by_role('button',name=label+' ',exact=False).first.click()
        p.keyboard.press(key)
    p.get_by_role('button',name='继续旅途').click()
    assert p.locator('.evasion kbd').inner_text()=='V'
    slot=p.locator('[data-combat-slot="0"]:visible')
    assert slot.locator('kbd').inner_text()=='H'
    p.keyboard.press('v')
    observe(p,"window.__ASHEN__.events().some(e=>e.actorId==='player'&&e.moveId==='dodge'&&e.phase==='start')")
    p.wait_for_timeout(650)
    move=slot.get_attribute('data-combat-skill')
    p.keyboard.press('h')
    observe(p,"window.__ASHEN__.events().some(e=>e.actorId==='player'&&e.phase==='start'&&e.moveId==="+json.dumps(move)+")")
    p.locator('.field-links').get_by_role('button',name='装配招式').click()
    assert p.locator('.book-loadout').inner_text().find('H')>=0
    assert not errors,errors
    ctx.close()
    return {'dodge':'V','slot0':'H','fired':move,'returnFocus':['newGame','practiceGame'],'errors':errors}


def save_scope(browser,url):
    ctx,p,errors=open_page(browser,url,320,568,True)
    p.locator('#newGame').tap();p.locator('[data-class=mage]').tap();p.locator('#beginJourney').tap()
    observe(p,"window.__ASHEN__?.snapshot().scene==='Town'")
    p.reload();p.locator('#newGame').tap()
    assert p.locator('#muster-save-note').inner_text()=='踏入守火庭将替换当前正式档'
    p.get_by_role('button',name='返回',exact=True).tap()
    p.locator('#quickVault').tap();p.locator('[data-class=priest]').tap();p.locator('#beginVault').tap()
    observe(p,"window.__ASHEN__?.snapshot().scene==='Dungeon'")
    p.reload();p.locator('#quickVault').tap()
    assert p.locator('#muster-save-note').inner_text()=='重新出战将替换上次地窟进度'
    buttons=rects(p,'.path-select footer button')
    assert len(buttons)==3 and all(b['w']>=44 and b['h']>=44 and b['x']>=0 and b['y']+b['h']<=568.5 and b['x']+b['w']<=320.5 for b in buttons),buttons
    p.get_by_role('button',name='返回',exact=True).tap()
    p.locator('#continueGame').tap()
    observe(p,"window.__ASHEN__?.snapshot().scene==='Town'")
    assert p.locator('.vital-label strong').inner_text()=='星契法师'
    p.get_by_role('button',name='打开招式手册').tap()
    book=p.get_by_role('dialog',name='技能传承')
    assert p.locator('body > .native-skillbook').count()==1
    assert book.locator('.book-loadout button').count()==5
    book.locator('[data-skill=rime_bolt]').tap()
    assert '凝霜针' in book.locator('.skill-detail').inner_text()
    assert book.evaluate('e=>e.scrollWidth<=e.clientWidth+2')
    book.get_by_role('button',name='关闭面板').tap()
    assert not errors,errors
    ctx.close()
    return {'campaignAfterQuickVault':'星契法师','isolatedQuickVault':'狂怒祭司','stickyActions':3,'errors':errors}


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--url',required=True);a.add_argument('--before');a.add_argument('--output',type=Path,required=True)
    a.add_argument('--chromium',required=True);args=a.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    assert all(urlparse(url).hostname in ('localhost','127.0.0.1','::1') for url in (args.url,args.before) if url)
    result={}
    with sync_playwright() as pwm:
        browser=pwm.chromium.launch(executable_path=args.chromium,headless=True,args=['--use-angle=metal'])
        for label,url,old in [('before',args.before,True),('after',args.url,False)]:
            if not url:continue
            result[label]={'desktop':desktop(browser,url,args.output,old)}
            for w,h in ((320,568),(568,320)):
                result[label][f'{w}x{h}']=mobile(browser,url,args.output,w,h,old)
            if not old:
                result[label]['keyboard']=remap(browser,url)
                result[label]['saveScope']=save_scope(browser,url)
            (args.output/'observations.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
        browser.close()
