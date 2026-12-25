"""New Journey → Training. Replay real two-tap chains and held attacks before/after; --whiff turns away from the target."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

STATE="""()=>{const a=window.__ASHEN__,v=a.snapshot(),s=v.combat??v,f=s.enemies?.filter(e=>!e.dead).sort((a,b)=>Math.abs(a.x-s.player.x)-Math.abs(b.x-s.player.x))[0];return {scene:v.scene,screen:v.screen,hero:s.player&&{x:s.player.x,y:s.player.y,z:s.player.z,dir:s.player.dir,action:s.player.action},foe:f&&{x:f.x,y:f.y,z:f.z,hp:f.hp},rig:a.art?.().find(x=>x.uid==='player')??null}}"""
EVENTS="""() => window.__ASHEN__.events().filter(e=>e.actorId==='player').map(e=>({t:e.time,type:e.type,class:e.actorClass,move:e.moveId,phase:e.phase,kind:e.kind,element:e.element,plate:e.shieldStroke,x:e.x,y:e.y,z:e.z,amount:e.amount,impact:e.data?.impact,id:e.id}))"""


def main():
    options=argparse.ArgumentParser(description=__doc__)
    options.add_argument('--baseline',type=int,required=True)
    options.add_argument('--candidate',type=int,required=True)
    options.add_argument('--chromium',required=True)
    options.add_argument('--output',type=Path,required=True)
    options.add_argument('--job',action='append',choices=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'])
    options.add_argument('--whiff',action='store_true')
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
                if args.whiff:
                    away='KeyA' if walk=='KeyD' else 'KeyD'
                    a.keyboard.down(away);a.clock.run_for(60);a.keyboard.up(away)
                print(variant,job,'positioned',flush=True)
                # Two fast presses distinguish kept input from a phantom repeat.
                a.keyboard.press('KeyJ');a.clock.run_for(34)
                a.keyboard.press('KeyJ');a.clock.run_for(250)
                serial=a.evaluate(EVENTS)
                first=[e for e in serial if e['type']=='action' and e['phase']=='start']
                first_hits=[e for e in serial if e['type']=='hit' and e['move']==first[0]['move']]
                assert first and (len(first)>=2 or variant=='baseline'),(variant,job,args.whiff,first)
                assert bool(first_hits)!=args.whiff,(variant,job,args.whiff,serial)
                a.screenshot(path=str(out/f'{variant}-{job}-chain.jpg'),type='jpeg',quality=91,timeout=2000)
                a.clock.run_for(1200)
                a.keyboard.down('KeyJ')
                held=None
                for _ in range(65):
                    a.clock.run_for(16)
                    action=a.evaluate(STATE)['hero']['action']
                    if action and action['kind']=='charge':
                        held=action
                        break
                a.keyboard.up('KeyJ');a.clock.run_for(290)
                events=a.evaluate(EVENTS)
                if not a.evaluate(STATE)['foe']: return_note='target defeated before hold'
                else:
                    assert held and held['kind']=='charge',(variant,job,held)
                    return_note=held['id']
                result={'build':stamp,'whiff':args.whiff,'trace':events,'chainMs':round(1000*(first[1]['t']-first[0]['t']),1) if len(first)>=2 else None,'errors':errors,'held':return_note}
                assert not errors
                (out/f'{variant}-{job}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
                print(variant,job,result['chainMs'],return_note,[(e['move'],e['element'],round(e['z'] or 0)) for e in first_hits],flush=True)
                c.close()
        b.close()


if __name__ == "__main__":
    main()
