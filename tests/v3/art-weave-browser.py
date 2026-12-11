"""Play the level-gated pair using real town controls, story dungeon keyboard casts, and isolated browser storage."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url',default='http://localhost:8080/')
parser.add_argument('--chromium',required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
snap='window.__ASHEN__.snapshot()'
events='window.__ASHEN__.events()'

def run(browser,path,lead,finish):
    context=browser.new_context(viewport={'width':1280,'height':760})
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    try:
        page.goto(args.url)
        page.locator('#newGame').click()
        page.locator('[data-class="'+path+'"]').click()
        page.locator('[data-difficulty="explore"]').click()
        page.locator('#beginJourney').click()
        page.wait_for_function(snap+".scene==='Town'")
        page.keyboard.press('KeyN')
        expect(page.locator('[data-weave-locked]')).to_be_visible()
        page.get_by_role('button',name='关闭面板').click()
        # Create a realistic, pre-weave level-eight save in this fresh, disposable Chrome context.
        # Store it while on title after a reload; no runtime state is injected into the fight.
        original=page.evaluate("JSON.parse(localStorage.getItem('ashen_oath_v2'))")
        original['level']=8
        original['xp']=0
        original['quests']['q1']='active'
        for book in original['books'].values():
            book['points']+=7
        page.reload()
        page.wait_for_selector('#continueGame')
        page.evaluate("s=>localStorage.setItem('ashen_oath_v2',JSON.stringify(s))",original)
        page.reload()
        page.locator('#continueGame').click()
        page.wait_for_function(snap+".scene==='Town'")
        page.keyboard.press('KeyN')
        page.locator('[data-weave-open]').click()
        page.get_by_label('连契起手').select_option(lead)
        page.get_by_label('连契收招').select_option(finish)
        page.locator('[data-weave-style=return]').click()
        page.locator('[data-weave-save]').click()
        expect(page.locator('[data-weave-open]')).to_contain_text('回锋')
        expect(page.locator('[data-weave-save]')).to_be_disabled()
        expect(page.locator('[data-weave-style=return]')).to_have_attribute('aria-pressed','true')
        page.screenshot(path=args.output/(path+'-book.jpg'),type='jpeg',quality=80)
        saved=page.evaluate("JSON.parse(localStorage.getItem('ashen_oath_v2'))")
        assert saved['flags']['artWeave:'+path]==lead+'|'+finish+'|return'
        assert original['books']==saved['books']
        page.get_by_role('button',name='关闭面板').click()
        page.keyboard.press('Tab')
        page.locator('[data-dungeon="rootcourt"]').click()
        page.locator('#enterDungeon').click()
        page.wait_for_function(snap+".scene==='Dungeon'&&"+snap+".combat")
        assert page.evaluate(snap+".campaign.run.dungeon")=='rootcourt'
        key=lambda art: 'Key'+page.locator('.hud > .hotbar [data-combat-skill="'+art+'"] kbd').first.inner_text().strip().upper()
        page.keyboard.press(key(finish))
        page.wait_for_function("id=>"+events+".some(e=>e.type==='action'&&e.phase==='start'&&e.moveId===id)",arg=finish)
        first=page.evaluate("id=>"+events+".filter(e=>e.type==='action'&&e.phase==='start'&&e.moveId===id).at(-1)",finish)
        page.wait_for_function("at=>"+snap+".combat.time>at+.85",arg=first['time'])
        page.keyboard.press(key(lead))
        page.wait_for_function("id=>"+events+".some(e=>e.kind==='art-weave'&&e.moveId===id)",arg=lead)
        award=page.evaluate(events+".filter(e=>e.kind==='art-weave').at(-1)")
        remaining=page.evaluate("id=>"+snap+".combat.player.cooldowns[id]",finish)
        assert abs(award['amount']-2)<1e-8 and 0<award['time']-first['time']<3, award
        page.screenshot(path=args.output/(path+'-dungeon.jpg'),type='jpeg',quality=76)
        page.reload()
        page.locator('#continueGame').click()
        page.wait_for_function(snap+".scene==='Dungeon'")
        assert page.evaluate(snap+".campaign.flags['artWeave:"+path+"']")==lead+'|'+finish+'|return'
        page.keyboard.press('KeyN')
        page.locator('[data-weave-open]').click()
        expect(page.locator('[data-weave-save]')).to_be_disabled()
        expect(page.get_by_label('连契收招')).to_be_disabled()
        page.reload()
        page.wait_for_selector('#quickVault')
        story=page.evaluate("localStorage.getItem('ashen_oath_v2')")
        page.locator('#quickVault').click()
        page.locator('[data-class="'+path+'"]').click()
        page.locator('#beginVault').click()
        page.wait_for_function(snap+".scene==='Dungeon'")
        quick=page.evaluate(snap+".campaign")
        assert quick['level']==1 and 'artWeave:'+path not in quick['flags']
        assert story==page.evaluate("localStorage.getItem('ashen_oath_v2')") and not errors, errors
        return {'path':path,'fixture':'old v2, Lv8, q1 active; seeded in newly created private profile',
                'lead':lead,'finish':finish,'actualOrder':[finish,lead],'refundSeconds':award['amount'],
                'elapsedSimSeconds':round(award['time']-first['time'],3),'remainingFirstCooldown':round(remaining,3),
                'liveEvent':award['text'],'reloadRestored':True,'vaultLevel':quick['level'],
                'vaultDidNotWriteStory':True,'pageErrors':errors}
    finally:
        context.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,channel='chrome')
    try:
        receipts=[run(browser,*spec) for spec in [('swordsman','cinder_slash','sky_break'),('guardian','guardian_crush','guardian_ram')]]
    finally:
        browser.close()
(args.output/'browser.json').write_text(json.dumps(receipts,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(receipts,ensure_ascii=False))
