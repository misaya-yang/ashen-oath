"""New Journey → Training. Compare planted Priest normals with a real enemy and keyboard movement."""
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
    args=options.parse_args()
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    jobs=['priest']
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
                gap=29
                if abs(dx)>gap:
                    a.keyboard.down(walk)
                    for _ in range(260):
                        a.clock.run_for(16)
                        q=a.evaluate(STATE)
                        if abs(q['foe']['x']-q['hero']['x'])<=gap+1:break
                    a.keyboard.up(walk)
                print(variant,job,'positioned',flush=True)
                before=a.evaluate(STATE)['hero']['x']
                poses=[]
                for i in range(4):
                    a.keyboard.press('KeyJ')
                    for t in range(30 if i==3 else 21):
                        a.clock.run_for(16)
                        state=a.evaluate(STATE)
                        h=state['hero']
                        if h['action'] and h['action']['id']=='priest_normal_4':
                            phase=h['action']['phase']
                            poses.append({'phase':phase,'x':round(h['x'],2),'frame':(state['rig'] or {}).get('geometry',{}).get('frame')})
                            f=out/f'{variant}-drop-{phase}.jpg'
                            if not f.exists():a.screenshot(path=str(f),type='jpeg',quality=92)
                after=a.evaluate(STATE)['hero']['x']
                trace=a.evaluate(EVENTS)
                chain=[e for e in trace if e['phase']=='start' and e['move'].startswith('priest_normal')]
                assert len(chain)==4,(variant,chain)
                assert any(e['type']=='hit' for e in trace),(variant,trace)
                if variant=='fix':assert any(e['type']=='hit' and e['move']=='priest_normal_4' for e in trace),(variant,trace)
                if variant=='fix':assert abs(after-before)<.02,(before,after,chain)
                assert not errors
                a.keyboard.down('KeyA')
                a.clock.run_for(260)
                a.keyboard.up('KeyA')
                moved=a.evaluate(STATE)['hero']['x']
                assert moved<after-15
                print(variant,stamp,before,after,moved,[(e['move'],e['x']) for e in chain],flush=True)
                (out/f'{variant}.json').write_text(json.dumps({'build':stamp,'startX':before,'endX':after,'directedX':moved,'poses':poses,'trace':trace,'errors':errors},ensure_ascii=False,indent=2))
                c.close()
        b.close()


if __name__ == "__main__":
    main()
