"""Play the actual first Vault room with six isolated characters, normal key input and read-only receipts."""
import argparse,json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
TACTICS={'mage':'well-lead','paladin':'lift-wave','assassin':'shadow-return','guardian':'ward-drive','priest':'chain-anvil','elementalist':'ice-conductor'}
SOURCE={'mage':'mage_spark','paladin':'paladin_rise','assassin':'assassin_backstab','guardian':'ward','priest':'priest_hook','elementalist':'elementalist_spike'}
FINISH={'paladin':'paladin_flame','assassin':'dodge','guardian':'guardian_crush','priest':'priest_quake','elementalist':'elementalist_thunder'}
VIEW="""() => {const c=window.__ASHEN__.snapshot().combat,k=a=>({id:a.uid,x:a.x,y:a.y,z:a.z,hp:a.hp,dir:a.dir,dead:a.dead,stagger:a.stagger,ward:a.statuses.ward||0,poise:a.poise,mark:a.statuses.reactionMark||0});return {t:c.time,p:k(c.player),es:c.enemies.map(k),shots:c.projectiles.map(a=>({id:a.sourceMove,x:a.x,y:a.y,z:a.z})),zones:c.zones.map(z=>[z.kind,z.x,z.y,z.radius])}}"""
def play(browser,url,out,job,old=False):
    with browser.new_context(viewport={'width':1280,'height':720},service_workers='block') as context:
        p=context.new_page();errs=[]
        p.on('pageerror',lambda e:errs.append(str(e)))
        p.on('response',lambda r:errs.append([r.status,r.url]) if r.status>=400 else None)
        p.clock.install();p.goto(url,wait_until='networkidle')
        stamp=p.locator('[data-running-build]').get_attribute('data-running-build')
        assert p.locator('#continueGame').is_disabled()
        p.locator('#quickVault').click();p.locator('[data-class='+job+']').click();p.locator('#beginVault').click()
        p.wait_for_function("window.__ASHEN__?.snapshot().scene==='Dungeon'&&!window.__ASHEN__.snapshot().paused")
        p.clock.pause_at(p.evaluate('Date.now()')+100);step=p.clock.run_for
        def state():return p.evaluate(VIEW)
        def events():return p.evaluate("window.__ASHEN__.events()")
        def just(f,i=0):return next((e for e in events() if e['id']>i and f(e)),None)
        bar={a.get_attribute('data-combat-skill'):a.locator('kbd').inner_text() for a in p.locator('[data-combat-slot]:visible').all() if a.get_attribute('data-combat-skill')}
        after=next((i for i in ('winter_well','aux_frost_sink') if i in bar),None) if job=='mage' else FINISH[job]
        assert after=='dodge' or after in bar,(job,after,bar)
        held=set()
        def hold(want):
            nonlocal held
            for code in held-want:p.keyboard.up(code)
            for code in want-held:p.keyboard.down(code)
            held=want
        def key(skill):return 'Key'+bar[skill] if bar[skill].isalpha() else 'Digit'+bar[skill]
        def wait_for(f,limit=125,ms=17,tag=''):
            for _ in range(limit):
                v=f()
                if v:return v
                step(ms)
            raise AssertionError((job,tag,state(),[(e.get('type'),e.get('moveId'),e.get('targetId'),e.get('phase')) for e in events()[-30:]]))
        def seek(dist,depth):
            for _ in range(120):
                q=state();me=q['p'];foes=[e for e in q['es'] if not e['dead'] and e['x']>=me['x']-2]
                if not foes:step(25);continue
                e=min(foes,key=lambda a:abs(a['x']-me['x'])+2*abs(a['y']-me['y']))
                dx=e['x']-me['x'];dy=e['y']-me['y'];w=set()
                if dx>dist:w.add('KeyD')
                if abs(dy)>depth:w.add('KeyS' if dy>0 else 'KeyW')
                if not w and me['stagger']<=0:
                    hold(set());return
                hold(w);step(34)
            raise AssertionError((job,'cannot approach',state()))
        step(160)
        if job=='guardian':
            p.keyboard.press(key('guardian_wall'));step(260);seek(55,20)
        else:
            seek({'paladin':98,'mage':295,'assassin':105,'priest':183,'elementalist':245}[job],18)
            if job=='assassin':
                # Make the original footprint meaningfully off the victim's
                # lane: a straight left dodge cannot return to that depth.
                hold({'KeyW'});step(185);hold(set())
            p.keyboard.press('KeyJ' if job=='mage' else key(SOURCE[job]))
        def contacted():
            if job=='guardian':return just(lambda e:e.get('phase')=='ward-absorb')
            return just(lambda e:e.get('type')=='hit' and e.get('moveId')==SOURCE[job] and e.get('actorId')=='player' and not e.get('data',{}).get('blocked') and not e.get('data',{}).get('secondary'))
        contact=wait_for(contacted,tag='real source contact')
        if job=='priest':
            wait_for(lambda:any(e['id']==contact['targetId'] and abs(e['x']-state()['p']['x'])<124 for e in state()['es']),tag='pull to feet')
        prompt=None
        if not old:
            wait_for(lambda:p.locator('[data-action-window=follow]:visible').count(),limit=33,tag='visible key')
            prompt=p.locator('[data-action-window=follow]:visible').inner_text()
            assert (bar[after] if after!='dodge' else 'Shift') in prompt,prompt
            p.screenshot(path=str(out/(job+'-prompt.jpg')),type='jpeg',quality=91)
        before=state();e0=max(e['id'] for e in events())
        if job=='assassin': hold({'KeyA'} if before['p']['x']>176 else {'KeyD'})
        if job in ('guardian','mage','priest'):
            face='KeyD' if before['p']['dir']>0 else 'KeyA'
            if not old:assert face[-1] in prompt,prompt
            hold({face})
        p.keyboard.press('ShiftLeft' if job=='assassin' else key(after));step(40);hold(set())
        wait_for(lambda:just(lambda e:e.get('actorId')=='player' and e.get('phase')=='start' and e.get('moveId')==after,e0),tag='paid follow-up starts')
        link=just(lambda e:e.get('kind')==TACTICS[job] and e.get('phase')=='class-link',e0)
        assert bool(link)!=old,(job,'unexpected route',link)
        # Captures are taken with the installed clock stopped: the two bundles
        # use the same offsets from their actual paid follow-up, not wall time.
        for stamp_ms,delta in ((0,0),(133,133),(300,167)):
            if delta:step(delta)
            p.screenshot(path=str(out/(job+('-'+str(stamp_ms) if stamp_ms!=300 else '')+'.jpg')),type='jpeg',quality=75)
        peak=state();step(470)
        actions=[{k:e[k] for k in ('type','phase','kind','moveId','targetId','actorId','amount','x','y','z','targetX','targetY','data') if k in e} for e in events() if e['id']>e0 and (e.get('moveId')==after or e.get('phase')=='class-link') and e['type'] in ('action','hit','projectile','zone')]
        if not old:
            hits=[e for e in actions if e['type']=='hit' and e.get('moveId')==after and not e.get('data',{}).get('secondary')]
            if job=='mage':
                ground=next(e for e in actions if e['type']=='zone' and e.get('kind')=='vortex' and e.get('phase')=='mark')
                assert abs(ground['y']-link['targetY'])<1 and link['targetId']==contact['targetId'] and hits
                assert any(hit.get('targetId')==contact['targetId'] for hit in hits)
            if job=='paladin':
                shots=[e for e in actions if e['type']=='projectile' and e.get('phase')=='release'];assert len(shots)==1 and shots[0]['data']['manualLane']
                assert any(e.get('targetId')==link['targetId'] for e in hits)
            if job=='assassin':
                t=link['targetX'];assert abs(peak['p']['x']-t)<abs(before['p']['x']-t)-20
                y=link['targetY'];assert abs(peak['p']['y']-y)<abs(before['p']['y']-y)-3
            if job=='guardian':assert before['p']['ward']>0 and peak['p']['ward']==0 and hits
            if job=='priest':
                shock=next(e for e in actions if e['type']=='zone' and e.get('kind')=='rupture' and e.get('phase')=='burst')
                assert abs(shock['x']-before['p']['x'])<75 and any(e.get('targetId')==link['targetId'] for e in hits)
                assert not any(e['type']=='zone' and e.get('phase')=='mark' for e in actions)
            if job=='elementalist':
                arc=next(e for e in actions if e['type']=='projectile' and e.get('phase')=='arc')
                assert arc['targetId']==link['targetId'] and any(e.get('kind')=='shatter' for e in actions)
        assert not errs and p.evaluate("localStorage.getItem('ashen_oath_v2')===null"),errs
        return {'job':job,'prompt':prompt,'build':stamp,'bar':bar,'tap':after,'sourceContact':contact,'before':before,'after':peak,'link':link,'events':actions,'errors':errs}
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--url',required=True);a.add_argument('--out',type=Path,required=True);a.add_argument('--job',action='append',choices=TACTICS);a.add_argument('--before',action='store_true');a.add_argument('--chromium',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');args=a.parse_args()
    assert urlparse(args.url).hostname in ('127.0.0.1','localhost','::1');args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        with pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal']) as b:
            for job in args.job or TACTICS:
                try:
                    r=play(b,args.url,args.out,job,args.before);(args.out/(job+'.json')).write_text(json.dumps(r,ensure_ascii=False,indent=2));print(job,r['link'] and r['link']['kind'],flush=True)
                except Exception as ex:
                    print(job,repr(ex),flush=True);raise
