"""Sample advanced identities from the production launcher and capture local frames."""
from pathlib import Path
import argparse, json
import subprocess
import sys
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--root',type=Path,default=Path.cwd())
parser.add_argument('--port',type=int,required=True)
parser.add_argument('--chromium',required=True)
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--baseline',action='store_true')
args=parser.parse_args()
capture=[
 ('mage','adv_1',False,[(56,'1-charge'),(90,'2-fire'),(74,'3-next'),(216,'4-arrival')]),
 ('elementalist','adv_1',False,[(56,'1-charge'),(90,'2-fire'),(74,'3-next'),(216,'4-arrival')]),
 ('mage','adv_3',True,[(97,'1-charge'),(150,'2-fire'),(136,'3-next'),(153,'4-arrival')]),
 ('elementalist','adv_3',True,[(97,'1-charge'),(150,'2-fire'),(136,'3-next'),(153,'4-arrival')]),
 ('mage','adv_4',False,[(120,'1-lock'),(88,'2-raise'),(101,'3-delay'),(147,'4-arrival')]),
 ('elementalist','adv_4',False,[(120,'1-lock'),(88,'2-raise'),(101,'3-delay'),(147,'4-arrival')]),
 ('swordsman','adv_2',False,[(54,'1-lead'),(107,'2-swing'),(120,'3-swing'),(323,'4-contact')]),
 ('paladin','adv_1',False,[(54,'1-lead'),(107,'2-swing'),(120,'3-swing'),(323,'4-contact')]),
 ('assassin','adv_1',False,[(54,'1-lead'),(107,'2-swing'),(120,'3-swing'),(323,'4-contact')]),
 ('guardian','adv_3',False,[(54,'1-lead'),(107,'2-swing'),(120,'3-swing'),(323,'4-contact')]),
 ('priest','adv_3',False,[(54,'1-lead'),(107,'2-swing'),(120,'3-swing'),(323,'4-contact')]),
]

def choose(browser,job,slug,hold,frames):
    move=job+'_'+slug
    dest=args.output/move
    dest.mkdir(parents=True,exist_ok=True)
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page()
    page.set_default_timeout(14000)
    issues=[]
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('response',lambda r:issues.append([r.status,r.url]) if r.status>=400 else None)
    key=page.keyboard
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
        key.press('KeyN')
        if job in ('mage','swordsman'):
            page.locator('.filters button',has_text='本体进阶').click()
            page.locator(f'[data-skill="{move}"]').click()
            page.locator(f'[data-equip-skill="{move}"][data-slot="0"]').click()
        else:
            page.locator('.filter-tabs button',has_text='本体进阶').click()
            page.locator(f'[data-art="{move}"]').click()
            page.locator('[data-bind-slot="0"]').click()
        key.press('Escape')
        page.wait_for_timeout(200)
        page.clock.pause_at((page.evaluate('Date.now()')+150)/1000)
        if slug=='adv_4' or job not in ('mage','elementalist'):
            # Approach with real input and use the read-only view to stop
            # in the same range despite each class's movement speed.
            key.down('KeyD')
            for _ in range(90):
                gap=page.evaluate('''()=>{const c=window.__ASHEN__.snapshot().combat;
                   return Math.min(...c.enemies.filter(e=>!e.dead).map(e=>e.x-c.player.x));
                }''')
                if 0<gap<=120:break
                page.clock.run_for(16)
            key.up('KeyD')
            assert 0 < gap <= 135,gap
        key.down('KeyU')
        for i,(delta,label) in enumerate(frames):
            if i==1 and hold:
                key.up('KeyU')

            page.clock.run_for(delta)
            page.screenshot(path=str(dest/(label+'.jpg')),type='jpeg',quality=90)
            if i==1 and hold and job=='elementalist':key.down('KeyW')
        key.up('KeyW')
        key.up('KeyU')
        page.clock.run_for(970)
        rows=page.evaluate("""move=>window.__ASHEN__.events().filter(e=>e.moveId===move&&e.actorId==='player').map(
           e=>[e.type,e.kind,e.phase,e.element,e.time,e.x,e.y,e.z,e.targetX,e.targetY,e.targetId,e.data])""",move)
        assert rows and not issues,(rows,issues)
        print(move,len(rows),'contacts',sum(r[0]=='hit' for r in rows),flush=True)
        if not args.baseline:
            assert any(r[0]=='hit' for r in rows),(move,rows)
            if job in ('mage','elementalist'):assert not any(r[3]=='sword' for r in rows)
            if job=='mage' and slug=='adv_3':
                assert sum(r[0]=='zone' and r[1]=='body-beam' and r[2]=='mark' for r in rows)==1
            if job=='elementalist' and slug=='adv_3':
                beams=[r for r in rows if r[0]=='zone' and r[1]=='rail-arc' and r[2]=='mark']
                assert len(beams)==3 and beams[-1][9]<beams[0][9],beams
            if job=='elementalist' and slug=='adv_4':
                assert any(r[1]=='crystal-lock' and r[2]=='strike' for r in rows)
            if job=='mage' and slug=='adv_4':
                assert any(r[1]=='gravity' and r[2]=='strike' for r in rows)
        (dest/'trace.json').write_text(json.dumps({'rows':rows,'issues':issues},ensure_ascii=False,indent=1))
    except Exception:
        page.screenshot(path=str(dest/'failure.jpg'))
        raise
    finally:
        ctx.close()

proc=subprocess.Popen([sys.executable,'start.py','--no-browser','--port',str(args.port)],cwd=args.root,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
try:
    for line in proc.stdout:
        if '游戏已就绪' in line:break
    else:raise RuntimeError('launch failed')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,headless=True)
        for record in capture:choose(browser,*record)
        browser.close()
finally:
    proc.terminate()
    proc.wait()
