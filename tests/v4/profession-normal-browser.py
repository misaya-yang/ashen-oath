"""Record before-and-after normal attacks via the production Journey flow.
Loads two existing start.py servers. Never writes saves or synthesizes combat events.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

STATE="""()=>{const a=window.__ASHEN__,v=a.snapshot(),s=v.combat??v,f=s.enemies?.filter(e=>!e.dead).sort((a,b)=>Math.abs(a.x-s.player.x)-Math.abs(b.x-s.player.x))[0];return {scene:v.scene,screen:v.screen,hero:s.player&&{x:s.player.x,y:s.player.y,z:s.player.z,dir:s.player.dir,action:s.player.action},foe:f&&{x:f.x,y:f.y,z:f.z,hp:f.hp},rig:a.art?.().find(x=>x.uid==='player')??null}}"""
EVENTS="""() => window.__ASHEN__.events().filter(e=>e.actorId==='player'&&(e.moveId?.includes('_normal_')||e.moveId?.startsWith('ground_')||e.moveId?.startsWith('mage_spark'))).map(e=>({type:e.type,move:e.moveId,phase:e.phase,kind:e.kind,element:e.element,plate:e.shieldStroke,accuracy:e.bladeSweep,impact:e.data?.impact,height:e.z,amount:e.amount,id:e.id}))"""


def main():
    options=argparse.ArgumentParser(description=__doc__)
    options.add_argument('--baseline',type=int,required=True)
    options.add_argument('--candidate',type=int,required=True)
    options.add_argument('--chromium',required=True)
    options.add_argument('--output',type=Path,required=True)
    options.add_argument('--job',action='append',choices=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'])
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
                rigs=[]
                for i in range(4 if job=='guardian' else 1):
                    old=a.evaluate(EVENTS);last=max([e['id'] for e in old],default=0)
                    a.keyboard.press('KeyJ')
                    captured=False
                    for t in range(36):
                        a.clock.run_for(16)
                        snap=a.evaluate(STATE)
                        rows=[e for e in a.evaluate(EVENTS) if e['id']>last]
                        if not captured and any(e['phase']=='strike' for e in rows):
                            a.screenshot(path=str(out/f'{variant}-{job}-{i+1}-strike.jpg'),type='jpeg',quality=92,timeout=2000)
                            captured=True
                            rigs.append({'phase':'strike','body':snap['rig']})
                        if any(e['type']=='hit' for e in rows):
                            a.clock.run_for(32) # Let the struck body and the contact sparks reach the visible canvas.
                            a.screenshot(path=str(out/f'{variant}-{job}-{i+1}-contact.jpg'),type='jpeg',quality=92,timeout=2000)
                            rigs.append({'phase':'contact','body':a.evaluate(STATE)['rig']})
                            a.clock.run_for(max(70,258-16*(t+1)))
                            break
                        if t>=20 and captured:break
                events=a.evaluate(EVENTS)
                (out/f'{variant}-{job}.json').write_text(json.dumps({'build':stamp,'trace':events,'error':errors,'rigs':rigs},ensure_ascii=False,indent=2)+'\n')
                compact=[(e['move'],e['type'],e['kind'],e['element'],round(e['height'] or 0,1)) for e in events if e['phase'] in ('strike','release') or e['type']=='hit'];print(variant,job,'done',compact,errors,flush=True)
                assert any(e['type']=='hit' for e in events),(variant,job,events)
                assert rigs and all(x['body']['sprite']['visible'] for x in rigs),(variant,job,rigs)
                assert not errors
                if variant=='fix' and job=='guardian':
                    assert [e['plate'] for e in events if e['phase']=='strike']==['drive','brace','lift','drop']
                    assert all(e['element']=='physical' for e in events if e['element'] is not None)
                if job in ('mage','elementalist'):
                    kind='orb' if job=='elementalist' and variant=='fix' else 'bolt'
                    assert any(e['kind']==kind and e['type']=='projectile' and e['phase']=='release' for e in events),(variant,job,events)
                c.close()
        b.close()


if __name__ == "__main__":
    main()
