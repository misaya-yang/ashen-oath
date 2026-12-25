"""Exercise Herl's phase-two read from an imported checkpoint and native keys."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--url',required=True)
p.add_argument('--chromium',required=True)
p.add_argument('--out',required=True,type=Path)
p.add_argument('--baseline',action='store_true')
args=p.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
fixture=Path(__file__).resolve().parents[2]/'tests/v2/fixtures/first-rootcourt-chief-thorn.raw.json'
save=json.loads(fixture.read_text())
# A standard imported save with reduced boss HP/closer feet avoids repeating
# phase one for every branch. Do not edit runtime or trigger a move through it.
save['run']['checkpoint']['player'].update(x=571,y=451)
save['run']['checkpoint']['enemies'][0].update(x=810,y=451,hp=698)

VIEW="""() => {
  const {scene,combat:c}=window.__ASHEN__.snapshot();
  const a=c?.enemies.find(e=>e.uid==='chief/chief'),p=c?.player;
  return {scene,time:c?.time,marks:c?.field?.marks,foe:a&&{x:a.x,y:a.y,hp:a.hp,phase:a.phase,action:a.action,status:a.statuses},
    hero:p&&{x:p.x,y:p.y,z:p.z,hp:p.hp}};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,headless=True)
    done={}
    for policy in (() if args.baseline else ('stay','step')) or ('baseline',):
        page=browser.new_page(viewport={'width':1280,'height':720})
        issues=[]
        page.on('pageerror',lambda e:issues.append(str(e)))
        page.on('response',lambda r:issues.append([r.status,r.url]) if r.status>=400 and '/assets/' in r.url else None)
        page.clock.install()
        page.goto(args.url,wait_until='domcontentloaded')
        page.locator('#newGame').wait_for()
        page.get_by_label('导入备份').set_input_files({'name':'checkpoint.json','mimeType':'application/json','buffer':json.dumps(save).encode()})
        page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Dungeon'")
        page.clock.pause_at(page.evaluate('Date.now()')+120)
        held=None
        footage,trace,cue_seen=set(),[],set()
        before=None
        for _ in range(185):
            s=page.evaluate(VIEW)
            if s['scene']!='Dungeon' or not s['hero'] or s['hero']['hp']<=0:break
            shot=None
            mark=next((m for m in s['marks'] or [] if m['kind']=='sunder' and not m.get('spent')),None)
            if policy=='baseline' and s['time']>=3.20:shot='baseline-second-phase'
            if mark:
                before=before or s['hero']['hp']
                cue_seen.add(mark['beat'])
                if mark['progress']>=.76:shot=f'{policy}-tell-{mark["beat"]}'
            if any(m['kind']=='sunder' and m.get('spent') for m in s['marks'] or []):
                strike=next(m for m in s['marks'] if m['kind']=='sunder' and m.get('spent'))
                shot=f'{policy}-strike-{strike["beat"]}'
            if policy=='step' and before is not None and s['foe']['status'].get('opening',0)>.60 and 2 in cue_seen:shot='step-opening'
            if shot and shot not in footage:
                footage.add(shot)
                page.screenshot(path=args.out/(shot+'.jpg'),type='jpeg',quality=87)
                trace.append({'shot':shot,'scene':s,'hud':page.locator('.boss-hud').inner_text()})
                if policy=='baseline' or shot.endswith('opening'):break
            next_key=None
            if mark and policy=='step':
                side=1 if mark['y']<=449 else -1
                if (s['hero']['y']-mark['y'])*side<54: next_key='KeyS' if side>0 else 'KeyW'
            if next_key!=held:
                if held:page.keyboard.up(held)
                if next_key:page.keyboard.down(next_key)
                held=next_key
            if policy=='stay' and 'stay-strike-2' in footage:break
            page.clock.run_for(80)
        if held:page.keyboard.up(held)
        events=page.evaluate("window.__ASHEN__.events().filter(e=>e.moveId==='herl-sunder')")
        message={'screens':sorted(footage),'trace':trace,'events':events,'issues':issues,'last':page.evaluate(VIEW)}
        done[policy]=message
        (args.out/'report.json').write_text(json.dumps(done,indent=2,ensure_ascii=False))
        assert not issues,issues
        if policy=='baseline':
            assert 'baseline-second-phase' in footage and not events,message
        else:
            strikes=[e for e in events if e['type']=='action' and e['phase']=='strike']
            assert [e['data']['beat'] for e in strikes]==[1,2],message
            hits=[e for e in events if e['type']=='hit' and e['targetId']=='player']
            opens=[e for e in events if e['type']=='action' and e['phase']=='opening']
            assert bool(hits)==(policy=='stay') and bool(opens)==(policy=='step'),message
            assert any('双裂穿庭' in row['hud'] for row in trace),message
        page.close()
    browser.close()
