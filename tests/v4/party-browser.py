"""Hero regression: production launcher → journey → town → training, actual keys.

Run against either build. No debug controls, storage injection or service mocks.
"""
from pathlib import Path
import argparse
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright

def hero(browser, args, job):
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page()
    page.set_default_timeout(12000)
    issues=[]
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('response',lambda r:issues.append([r.status,r.url]) if r.status>=400 else None)
    key=page.keyboard
    out=args.output/job
    out.mkdir(parents=True,exist_ok=True)
    def shot(name):
        page.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=92)
    def trace():
        return page.evaluate("""()=>window.__ASHEN__.events().filter(e=>
            e.actorId==='player'&&['action','projectile','hit','zone'].includes(e.type)
        ).map(e=>[e.type,e.moveId,e.element,e.kind,e.phase,e.actorClass])""")
    try:
        page.clock.install()
        page.goto(f'http://localhost:{args.port}/',wait_until='domcontentloaded')
        page.locator('#newGame').click()
        page.locator(f'[data-class="{job}"]').click()
        page.locator('#beginJourney').click()
        page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
        key.press('Escape')
        page.get_by_role('button',name='前往独立演武场').click()
        page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training'")
        page.wait_for_timeout(550)
        page.clock.pause_at((page.evaluate('Date.now()')+170)/1000)
        key.down('KeyJ')
        page.clock.run_for(155);shot('01-normal')
        page.clock.run_for(565);shot('02-charge')
        page.clock.run_for(530);key.up('KeyJ')
        page.clock.run_for(166);shot('03-release')
        page.clock.run_for(650)
        rows=trace()
        print(job,'held',json.dumps(rows,ensure_ascii=False),flush=True)
        mage=job in ('mage','elementalist')
        if mage and not args.baseline:
            charge,release=('mage_charge','mage_prism') if job=='mage' else ('elementalist_gather','elementalist_prism')
            assert any(r[0]=='projectile' and r[4]=='release' for r in rows),rows
            assert any(r[0]=='action' and r[1]==charge and r[2]=='arcane' and r[4]=='start' for r in rows),rows
            assert any(r[1]==release and r[0]=='hit' for r in rows),rows
            assert all(r[5]==job and r[3]!='cut' for r in rows),rows
            assert not any(r[2]=='sword' or (r[1] or '').startswith(('sword_','ground_')) for r in rows),rows
        page.clock.resume()
        key.press('KeyN')
        rune=page.locator('.skill-runes-panel button').first
        rune.wait_for()
        if not args.baseline:
            assert rune.is_enabled()
            rune.click()
            assert rune.get_attribute('aria-pressed')=='true'
        else:
            print(job,'rune disabled?',rune.is_disabled(),flush=True)
        if job in ('mage','swordsman'):
            page.locator('.filters button',has_text='本体进阶').click()
            page.locator(f'[data-skill="{job}_adv_1"]').click()
            page.locator(f'[data-equip-skill="{job}_adv_1"][data-slot="0"]').click()
        else:
            page.locator('.filter-tabs button',has_text='本体进阶').click()
            page.locator(f'[data-art="{job}_adv_1"]').click()
            page.locator('[data-bind-slot="0"]').click()
        shot('04-book')
        key.press('Escape')
        page.wait_for_timeout(320)
        page.clock.pause_at((page.evaluate('Date.now()')+150)/1000)
        key.down('KeyU')
        for i in range(4):
            page.clock.run_for(145)
            shot(f'05-volley-{i}')
        key.up('KeyU')
        page.clock.run_for(780)
        advanced=[r for r in trace() if r[1]==job+'_adv_1']
        print(job,'advanced',json.dumps(advanced,ensure_ascii=False),'errors',issues,flush=True)
        assert advanced and not issues,(advanced,issues)
        if mage and not args.baseline:
            assert [r[2] for r in advanced if r[0]=='projectile' and r[4]=='release']==['fire','frost','lightning'],advanced
            assert any(r[0]=='hit' for r in advanced),advanced
        (out/'trace.json').write_text(json.dumps({'normal':rows,'advanced':advanced,'issues':issues},ensure_ascii=False,indent=1))
    except Exception:
        shot('error')
        raise
    finally:
        ctx.close()

if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2])
    arg.add_argument('--port',type=int,default=18871)
    arg.add_argument('--chromium',required=True)
    arg.add_argument('--output',type=Path,required=True)
    arg.add_argument('--baseline',action='store_true')
    arg.add_argument('--jobs',nargs='+',default=['mage','elementalist','swordsman','assassin','paladin','priest','guardian'])
    args=arg.parse_args()
    proc=subprocess.Popen([sys.executable,'start.py','--no-browser','--port',str(args.port)],cwd=args.root,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    try:
        for line in proc.stdout:
            if '游戏已就绪' in line:break
        else:raise RuntimeError('launch failed')
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=args.chromium,headless=True)
            for job in args.jobs:hero(browser,args,job)
            browser.close()
    finally:
        proc.terminate()
        proc.wait()
