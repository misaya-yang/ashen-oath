"""Record before-and-after normal attacks via the production Journey flow.
Loads two existing start.py servers. Never writes saves or synthesizes combat events.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

STATE="""()=>{const a=window.__ASHEN__,v=a.snapshot(),s=v.combat??v,f=s.enemies?.filter(e=>!e.dead).sort((a,b)=>Math.abs(a.x-s.player.x)-Math.abs(b.x-s.player.x))[0];return {scene:v.scene,screen:v.screen,hero:s.player&&{x:s.player.x,y:s.player.y,z:s.player.z,dir:s.player.dir,action:s.player.action},foe:f&&{x:f.x,y:f.y,z:f.z,hp:f.hp},rig:a.art?.().find(x=>x.uid==='player')??null}}"""
EVENTS="""() => window.__ASHEN__.events().filter(e=>e.actorId==='player').map(e=>({type:e.type,class:e.actorClass,move:e.moveId,phase:e.phase,kind:e.kind,element:e.element,plate:e.shieldStroke,x:e.x,y:e.y,z:e.z,amount:e.amount,impact:e.data?.impact,id:e.id}))"""


def main():
    options=argparse.ArgumentParser(description=__doc__)
    options.add_argument('--baseline',type=int,required=True)
    options.add_argument('--candidate',type=int,required=True)
    options.add_argument('--chromium',required=True)
    options.add_argument('--output',type=Path,required=True)
    options.add_argument('--job',action='append',choices=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'])
    options.add_argument('--long',action='store_true')
    args=options.parse_args()
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    jobs=args.job or ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
        for variant,port in [('baseline',args.baseline),('fix',args.candidate)]:
            for job in jobs:
                c=b.new_context(viewport={'width':1280,'height':720})
                a=c.new_page();errors=[]
                a.on('pageerror',lambda e:errors.append(str(e)))
                a.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
                a.goto(f'http://127.0.0.1:{port}/',wait_until='domcontentloaded')
                stamp = a.locator('[data-running-build]').get_attribute('data-running-build')
                a.locator('#newGame').click()
                a.locator(f'[data-class="{job}"]').click()
                a.locator('#beginJourney').click()
                a.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
                a.keyboard.press('Escape')
                a.get_by_role('button',name='前往独立演武场').click()
                a.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training'")
                a.wait_for_timeout(675)
                a.clock.install()
                a.clock.pause_at((a.evaluate('Date.now()')+130)/1000)
                a.clock.run_for(250)
                start=a.evaluate(STATE);print(variant,job,'loaded',a.locator('canvas').count(),flush=True)
                h,f=start['hero'],start['foe']
                assert f and h,(variant,job,start)
                if abs(f['y']-h['y'])>8:
                    a.keyboard.down('KeyS' if f['y']>h['y'] else 'KeyW')
                    for _ in range(160):
                        a.clock.run_for(16)
                        q=a.evaluate(STATE)
                        if abs(q['foe']['y']-q['hero']['y'])<=7:break
                    a.keyboard.up('KeyS' if f['y']>h['y'] else 'KeyW')
                q=a.evaluate(STATE)
                dx=q['foe']['x']-q['hero']['x'];walk='KeyD' if dx>0 else 'KeyA'
                gap=170 if job in ('mage','elementalist') else 60
                if abs(dx)>gap:
                    a.keyboard.down(walk)
                    for _ in range(260):
                        a.clock.run_for(16)
                        q=a.evaluate(STATE)
                        if abs(q['foe']['x']-q['hero']['x'])<=gap+1:break
                    a.keyboard.up(walk)
                print(variant,job,'positioned',flush=True)
                long=args.long
                a.keyboard.down('KeyJ')
                if long:
                    for _ in range(100):
                        a.clock.run_for(16)
                        action=a.evaluate(STATE)['hero']['action']
                        if action and action['kind']=='charge' and action['elapsed']>=.84:break
                else:
                    a.clock.run_for(610)
                held=a.evaluate(STATE)
                a.clock.run_for(25)
                label=a.locator('.charge-readout')
                hint=label.inner_text() if label.count() else ''
                a.screenshot(path=str(out/f'{variant}-{job}-gather.jpg'),type='jpeg',quality=91,timeout=2000)
                a.keyboard.up('KeyJ')
                a.clock.run_for(180)
                struck=a.evaluate(STATE)
                a.screenshot(path=str(out/f'{variant}-{job}-release.jpg'),type='jpeg',quality=91,timeout=2000)
                a.clock.run_for(350)
                events=a.evaluate(EVENTS)
                (out/f'{variant}-{job}.json').write_text(json.dumps({'build':stamp,'trace':events,'error':errors,'held':held,'hint':hint,'struck':struck},ensure_ascii=False,indent=2)+'\n')
                gather='mage_charge' if job in ('mage','elementalist') else 'sword_charge'
                if variant=='fix' and job not in ('mage','swordsman'):
                    gather=job+'_gather'
                assert held['hero']['action']['id']==gather,(variant,job,held)
                if variant=='fix':
                    assert all(e['class']==job for e in events),(variant,job,events)
                release='mage_prism' if job in ('mage','elementalist') else 'sword_crescent' if job=='swordsman' and long else job+'_charged' if long else 'sword_heavy'
                if variant=='fix' and job=='elementalist':release='elementalist_prism'
                if variant=='fix' and not long and job not in ('mage','swordsman','elementalist'):release=job+'_short_charge'
                assert any(e['type']=='action' and e['phase']=='strike' and e['move']==release for e in events),(variant,job,events)
                assert not errors,(variant,job,errors)
                assert any(e['type']=='hit' and e['move']==release for e in events),(variant,job,events)
                print(variant,job,repr(hint),[(e['move'],e['kind'],e['amount']) for e in events if e['type'] in ('hit','sound','zone')],flush=True)
                c.close()
        b.close()


if __name__ == "__main__":
    main()
