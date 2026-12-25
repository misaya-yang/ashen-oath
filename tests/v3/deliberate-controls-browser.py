"""Real keyboard edges, a normal vault, and an existing custom layout on a disposable profile."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ENV='ashen_oath_controls_v3'
TRACE="() => window.__ASHEN__.events().filter(e=>e.actorId==='player'&&((e.type==='action'&&e.phase==='start')||e.phase==='formation')).map(e=>({id:e.id,move:e.moveId,phase:e.phase}))"


def replay(browser,url,out,legacy=False):
    with browser.new_context(viewport={'width':1280,'height':720},service_workers='block') as ctx:
        p=ctx.new_page();errs=[]
        p.on('pageerror',lambda e:errs.append(str(e)))
        p.on('response',lambda r:errs.append([r.status,r.url]) if r.status>=400 else None)
        old={'light':'KeyG','jump':'KeyJ','heal':'ShiftRight','slot0':'Digit1','parry':'Digit2'}
        encoded=json.dumps(old,separators=(',',':'))
        if legacy:
            ctx.add_init_script(f"localStorage.setItem('{ENV}',{json.dumps(encoded)});")
        p.clock.install();p.goto(url,wait_until='networkidle')
        if legacy:
            assert p.evaluate(f"localStorage.getItem('{ENV}')")==encoded
            p.get_by_role('button',name='进入演武场').click();p.locator('[data-practice-class=guardian]').click()
        else:
            assert p.locator('#continueGame').is_disabled()
            p.locator('#quickVault').click();p.locator('[data-class=guardian]').click();p.locator('#beginVault').click()
        scene='Training' if legacy else 'Dungeon'
        p.wait_for_function(f"window.__ASHEN__?.snapshot().scene==='{scene}'&&!window.__ASHEN__.snapshot().paused")
        p.clock.pause_at(p.evaluate('Date.now()')+130)
        p.clock.run_for(730)
        slot=p.locator('[data-combat-slot="4"]:visible');move=slot.get_attribute('data-combat-skill')
        controls=p.locator('.field-actions span kbd').all_inner_texts()
        assert controls==(['左 Shift','J','2'] if legacy else ['Shift','空格','K']),controls
        assert slot.locator('kbd').inner_text()==('Y' if legacy else 'G')
        actions=[];first_jump_z=None;awake_cd_after_jumps=None
        def edge(key,dt,expect=None,forbid=()):
            initial=max((e['id'] for e in p.evaluate(TRACE)),default=0)
            p.keyboard.press(key);p.clock.run_for(dt)
            fresh=[e for e in p.evaluate(TRACE) if e['id']>initial]
            if expect:assert any(e['move']==expect and e['phase']=='start' for e in fresh),(key,expect,fresh)
            assert not any(e['move'] in forbid for e in fresh),(key,forbid,fresh)
            actions.append({'key':key,'new':[(e['move'],e['phase']) for e in fresh]})
        if legacy:
            # Space has no action in this layout. Focus the actual awakening button
            # before pressing it, proving the native HTML button doesn't cast either.
            slot.focus();edge('Space',220,forbid=(move,'jump'))
            edge('KeyG',740,'guardian_normal_1',(move,))
            edge('KeyJ',120,'jump',(move,));p.clock.run_for(1000)
            edge('ShiftLeft',760,'dodge');edge('Digit2',710,'parry');edge('KeyY',1750,move)
            assert p.evaluate(f"localStorage.getItem('{ENV}')")==encoded
            assert p.evaluate("localStorage.getItem('ashen_oath_v2')===null")
        else:
            slot.focus()
            edge('Space',120,'jump',(move,))
            first_jump_z=p.evaluate("window.__ASHEN__.snapshot().combat.player.z");assert first_jump_z>15,first_jump_z
            # Repeated physical Space presses during an actual jump may buffer
            # the next jump, but must never spend the dedicated awakening.
            for _ in range(4):edge('Space',85,forbid=(move,))
            p.clock.run_for(1400)
            awake_cd_after_jumps=p.evaluate("id=>window.__ASHEN__.snapshot().combat.player.cooldowns[id]??0",move)
            assert awake_cd_after_jumps==0,awake_cd_after_jumps
            # Retreat instead of using two forward dodges straight into the
            # starting pack. Hitstun legitimately rejects inputs; use one G at
            # an observed actionable frame, never retry it or change game state.
            p.keyboard.down('KeyA')
            edge('ShiftLeft',730,'dodge',(move,));edge('ShiftRight',730,'dodge',(move,))
            p.keyboard.up('KeyA');edge('KeyK',450,'parry',(move,))
            ready="() => {const c=window.__ASHEN__.snapshot().combat,p=c.player;return !p.dead&&!p.action&&!c.hitstop&&p.stagger<=0&&p.z===0;}"
            for _ in range(90):
                if p.evaluate(ready):break
                p.clock.run_for(17)
            assert p.evaluate(ready),'No actionable grounded frame after guard'
            edge('KeyG',1750,move)
            assert (move,'formation') in actions[-1]['new']
            p.screenshot(path=str(out/'vault-controls.jpg'),type='jpeg',quality=83)
        p.locator('.field-links').get_by_role('button',name='查看战斗手札').click()
        help_text=p.locator('.key-guide').inner_text()
        assert ('J / 左 Shift' in help_text if legacy else '空格 / Shift' in help_text)
        assert ('1 I O P / Y' in help_text if legacy else 'U I O P / G' in help_text)
        if not legacy:p.screenshot(path=str(out/'controls-handbook.jpg'),type='jpeg',quality=85)
        assert not errs,errs
        controls_unchanged=p.evaluate(f"localStorage.getItem('{ENV}')")==(encoded if legacy else None)
        campaign_untouched=p.evaluate("localStorage.getItem('ashen_oath_v2')===null")
        assert controls_unchanged and campaign_untouched
        return {'scene':scene,'hud':controls,'awakeningId':move,'trace':actions,'firstJumpHeight':first_jump_z,'awakeningCooldownAfterFiveSpaces':awake_cd_after_jumps,'sourceKeyUnchanged':controls_unchanged,'noCampaignSaveCreated':campaign_untouched,'errors':errs}


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--url',required=True);ap.add_argument('--chromium',required=True);ap.add_argument('--output',type=Path,required=True);a=ap.parse_args()
    assert urlparse(a.url).hostname in ('127.0.0.1','localhost','::1')
    a.output.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        with pw.chromium.launch(executable_path=a.chromium,args=['--use-angle=metal']) as browser:
            results={}
            for mode in (False,True):
                key='v3Overrides' if mode else 'newProfile';results[key]=replay(browser,a.url,a.output,mode)
                (a.output/'receipt.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
                print(key,results[key]['hud'],flush=True)
