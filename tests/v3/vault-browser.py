"""Play the entire seven-room Vault from a fresh campaign using only public controls."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', default='http://localhost:8080/')
parser.add_argument('--chromium', required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--frames-per-decision', type=int, default=5)
parser.add_argument('--profession', default='elementalist')
parser.add_argument('--touch',action='store_true',help='Use the native mobile map/debrief and choose boons by touch; keep the same combat input.')
parser.add_argument('--viewport',default='1280x720',help='Viewport in CSS pixels, e.g. 390x844.')
parser.add_argument('--departure-record',action='store_true',help='After confirmed victory/reload, return to town and verify pre-departure record before starting the next run.')
parser.add_argument('--direct',action='store_true',help='Exercise the isolated title shortcut, choose three real blessings and reload the result.')
parser.add_argument('--difficulty',choices=['explore','standard','challenge'],default='explore')
parser.add_argument('--require-vault-art', action='store_true')
parser.add_argument('--expected-build')
parser.add_argument('--scouted-replay',type=int,choices=[0,1])
parser.add_argument('--enemy-stress', action='store_true')
parser.add_argument('--require-specialist-art', action='store_true')
parser.add_argument('--restart-before-entry', type=int, choices=(0,1,2), default=0,
                    help='Use ordinary retreat and retry controls to advance the authored boss rotation.')
args = parser.parse_args()
if args.require_specialist_art:
    args.enemy_stress=True
args.output.mkdir(parents=True, exist_ok=True)

READ = """() => {
  const s=window.__ASHEN__.snapshot(), c=s.combat, campaign=s.campaign, run=campaign?.run;
  return {scene:s.scene,paused:s.paused,interaction:s.interaction,
    room:run?.room,route:campaign?.route,runId:run?.id,events:run?.events,slain:run?.slain,
    profession:campaign?.profession,slots:campaign?.professionBars?.[campaign?.profession],
    hp:c?.player.hp,maxHp:c?.player.maxHp,p:c?.player,complete:c?.complete,wave:c?.encounter?.wave,nextIn:c?.encounter?.nextIn,
    bloodMoon:c?.bloodMoon,enemies:c?.enemies.filter(a=>!a.dead).map(e=>({id:e.uid,kind:e.definitionId,
      boss:e.boss,elite:e.elite,affixes:e.affixes,phase:e.phase,hp:e.hp,x:e.x,y:e.y,
      collapse:e.statuses.bossCollapse,action:e.action})),
    result:campaign?.result,gear:campaign?.gear?.items.length};
}"""
SKILLS = ('KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyG')
OBJECTS = {'vault-3': 'vault-3-chest', 'vault-5': 'vault-5-altar'}
EXPECTED_WAVES = {'vault-1': (10, 22), 'vault-2': (10, 23), 'vault-4': (12, 25), 'vault-6': (10, 23)}
DEFAULT_SLOTS = {
    'elementalist': ['elementalist_orb', 'elementalist_spike', 'elementalist_thunder', 'elementalist_well', 'elementalist_awakening'],
}
READ_BOSS_EVENTS = """() => window.__ASHEN__.events().filter(e=>
  e.actorId==='vault-7/chief'&&e.type==='phase'||
  e.targetId==='vault-7/chief'&&(e.type==='kill'||e.moveId==='boss_execute'&&e.type==='hit')
)"""
READ_ENEMY_STRESS = """room => window.__ASHEN__.events().filter(e=>
  e.actorId?.startsWith(room+'/')&&(
    e.kind==='summon'&&e.phase==='arrive'||e.kind==='detonation'&&e.phase==='burst'
  )
)"""
READ_REPLAY = """() => {
  const {campaign:c}=window.__ASHEN__.snapshot(), run=c.run;
  return {id:run.id,seed:run.delve.seed,room:run.room,difficulty:run.difficulty,profession:c.profession??c.classId,
    result:c.result,rewards:{runes:c.runes,xp:c.xp,level:c.level,claims:c.claims,gear:c.gear},
    records:c.vaultClearRecords,earned:run.earned};
}"""


def run(browser, receipt):
    width,height=map(int,args.viewport.split('x'))
    context = browser.new_context(viewport={'width':width,'height':height},has_touch=args.touch,is_mobile=args.touch)
    page = context.new_page()
    page.add_init_script('''(() => {
      const start=OscillatorNode.prototype.start;
      let ids=new WeakMap(),next=0,rows=[];
      OscillatorNode.prototype.start=function(...args){
        let id=ids.get(this.context);
        if(!id){id=++next;ids.set(this.context,id)}
        rows.push([id,this.frequency.value,this.type]); return start.apply(this,args)
      };
      window.readTones=()=>rows.splice(0);
    })();''')
    def act(selector):
        target=page.locator(selector)
        if args.touch:target.tap()
        else:target.click()

    def target_size(target, minimum=44):
        box=target.bounding_box()
        assert box and box['width']>=minimum-.5 and box['height']>=minimum-.5,box
        return [round(box['width'],1),round(box['height'],1)]
    page_errors, missing, console_warnings, encountered = [], [], [], set()
    receipt.update(pageErrors=page_errors, failedResponses=missing, consoleWarnings=console_warnings)
    page.on('pageerror', lambda error: page_errors.append(str(error)))
    page.on('response', lambda response: missing.append([response.status, response.url]) if response.status >= 400 else None)
    page.on('console', lambda message: console_warnings.append({'type': message.type, 'text': message.text, 'location': message.location})
            if message.type in ('error', 'warning') else None)
    page.goto(args.url, wait_until='networkidle')
    receipt['build'] = page.locator('[data-running-build]').get_attribute('data-running-build')
    if args.expected_build:
        assert receipt['build']==args.expected_build,receipt['build']
    receipt['url'] = page.url
    receipt['title'] = page.title()
    if args.direct:
        page.screenshot(path=args.output/'title.jpg',type='jpeg',quality=91)
        page.locator('#newGame').click()
        page.locator('[data-class=swordsman]').click()
        page.locator('#beginJourney').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        page.reload(wait_until='networkidle')
        story=page.evaluate("localStorage.getItem('ashen_oath_v2')")
        assert story
        page.locator('#quickVault').click()
    else:
        page.locator('#newGame').click()
    page.locator('[data-class="'+args.profession+'"]').click()
    page.locator('[data-difficulty="'+args.difficulty+'"]').click()
    receipt['difficulty']=args.difficulty
    if args.direct:
        page.screenshot(path=args.output/'choices.jpg',type='jpeg',quality=90)
        page.locator('#beginVault').click()
    else:
        page.locator('#beginJourney').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        page.keyboard.press('Tab')
        page.locator('#showDelves').click()
        page.locator('[data-mode=dungeon]').click()
        page.locator('#enterDelve').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    for _ in range(args.restart_before_entry):
        page.keyboard.press('Escape')
        page.get_by_role('button',name='结束远征 · 保留已获物品').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Results'")
        page.locator('#retryDungeon').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    receipt['renderer']=page.evaluate("window.__ASHEN__.renderer()")
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()')+180)
    taken={}
    effects={}
    held = set()
    rooms = []
    receipt['rooms'] = rooms
    shots = []
    receipt['screenshots'] = shots
    advance_ms=round(args.frames_per_decision*1000/60)
    previous, latest, target_id = None, None, None
    stressed = set()
    recorded_tells = set()
    last_skill, last_light, last_dodge = -30, -30, -30

    def screenshot(name):
        path = name+'.jpg'
        page.screenshot(path=args.output/path,type='jpeg',quality=88)
        shots.append(path)

    def keys(wanted):
        for key in sorted(held-wanted):
            page.keyboard.up(key)
        for key in sorted(wanted-held):
            page.keyboard.down(key)
        held.clear()
        held.update(wanted)

    def toward(dx, dy, horizontal, vertical):
        wanted=set()
        if abs(dx)>horizontal:
            wanted.add('KeyD' if dx>0 else 'KeyA')
        if abs(dy)>vertical:
            wanted.add('KeyS' if dy>0 else 'KeyW')
        return wanted

    frames=0
    for i in range(3800):
        s=page.evaluate(READ)
        if s['room']=='vault-7' and s['scene'] in ('Dungeon','Results'):
            frame=page.evaluate(READ_BOSS_EVENTS)
            if frame:
                receipt['bossEvents']=list({e['id']:e for e in receipt.get('bossEvents',[])+frame}.values())
        receipt['last']={k:s[k] for k in ('scene','route','room','hp','wave','complete','events','slain','enemies','interaction')}
        receipt['last']['playerPosition']=[s['p']['x'],s['p']['y']] if s.get('p') else None
        if s['scene']=='Results':
            receipt['result']=s['result']
            receipt['gearItems']=s.get('gear',0)
            receipt['campaignRunId']=s['runId']
            receipt['simulatedMs']=frames*advance_ms
            screenshot('result')
            break
        if s['route']=='results':
            keys(set())
            if s['result']['reason']!='victory':
                receipt['result']=s['result']
                screenshot('defeat')
                raise AssertionError('Player fell in '+str(s['room']))
            if 'defeated' not in encountered:
                screenshot('vault-7-defeated')
                encountered.add('defeated')
            page.clock.run_for(advance_ms)
            continue
        if s['scene']!='Dungeon' or not s.get('p'):
            keys(set())
            page.clock.run_for(advance_ms)
            continue
        p=s['p']
        room=s['room']
        enemies=s.get('enemies',[])
        if room!=previous:
            latest={'room':room,'entryHp':round(s['hp']),'waves':[],'elites':[]}
            rooms.append(latest)
            previous=room
            target_id=None
            latest['actors']=page.evaluate("""window.__ASHEN__.art().flatMap(e=>e.sprite?[
                {id:e.uid,texture:e.sprite.texture,frame:e.sprite.frame}]:[])""")
            print(room,'HP',round(s['hp']),flush=True)
            screenshot(room+'-arrival')
            entered_at=frames
        if args.direct:
            if room in ('vault-2','vault-4','vault-6') and (frames-entered_at)*advance_ms>=500 and 'squad' not in latest:
                active=page.evaluate("""() => window.__ASHEN__.art().flatMap(a=>a.sprite?.texture?.endsWith('-march')?[
                    {id:a.uid,texture:a.sprite.texture,frame:a.sprite.frame}]:[])""")
                expected={'vault-2':'actor:sentinel-march','vault-4':'actor:oracle-march','vault-6':'actor:ram-march'}[room]
                assert any(a['texture']==expected for a in active),(room,active,latest['actors'])
                latest['squad']=active
                screenshot(room+'-squad')
            if s.get('wave') and enemies:
                latest.setdefault('waveCounts',{}).setdefault(str(s['wave']),len(enemies))
            if room=='vault-1' and 0<(s.get('nextIn') or 0)<.25 and 'reinforcements' not in encountered:
                screenshot('reinforcements')
                encountered.add('reinforcements')
            offered=page.locator('[data-boon]').evaluate_all("els=>els.map(e=>e.dataset.boon)")
            if offered and room not in taken:
                assert len(set(offered))==3 and not set(taken.values()).intersection(offered),offered
                if room=='vault-3' and not args.touch:
                    chest=page.get_by_role('status').filter(has_text='烛匣已开')
                    assert chest.count()==1,'The opened chest receipt should be visible with the boon choices'
                    latest['chestReceipt']=chest.evaluate('''toast=>{
                        const r=toast.getBoundingClientRect();
                        const cards=Array.from(document.querySelectorAll('.vault-draft [data-boon]'));
                        return {height:r.height, overlaps:cards.some(card=>{
                            const a=card.getBoundingClientRect();
                            return r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top;
                        })};
                    }''')
                    assert latest['chestReceipt']['height']<=44 and not latest['chestReceipt']['overlaps'],latest['chestReceipt']
                screenshot(room+'-draft')
                options=page.locator('[data-boon]')
                paired=page.locator('[data-boon][data-resonance]')
                # 18 current boons: pick a real pairing when offered, otherwise
                # any offered card can be legal. Never alter the draft or save.
                card=paired.first if paired.count() else options.first
                choice=card.get_attribute('data-boon')
                if args.touch:
                    latest['touchBoons']=[target_size(options.nth(i)) for i in range(3)]
                    if room=='vault-1':
                        page.get_by_role('button',name='暂不选').tap()
                        assert page.locator('[data-boon]').count()==0
                        assert page.evaluate("()=>!Object.keys(window.__ASHEN__.snapshot().campaign.run.events).some(id=>id.startsWith('vault.boon.'))")
                        page.get_by_role('button',name='余火赐福 · 尚未选择').tap()
                        assert options.count()==3
                    card.tap()
                elif room=='vault-3':
                    card.click()
                else:
                    page.keyboard.press(card.locator('kbd').inner_text())
                page.clock.run_for(100)
                assert page.locator('[data-boon]').count()==0 and page.locator('.vault-boons span').count()==len(taken)+1
                taken[room]=choice
                receipt['chosen']=taken
            for effect in page.evaluate("window.__ASHEN__.events().filter(e=>e.type==='zone'&&e.kind?.startsWith('boon-')).slice(-8)"):
                if effect['kind'].startswith('boon-link-') and effect.get('phase') in ('burst','pulse') and 'confluence' not in receipt:
                    receipt['confluence']=effect
                    screenshot(room+'-confluence')
                if effect['kind'] not in effects:
                    effects[effect['kind']]=effect
                    screenshot(room+'-'+effect['kind'])
                    receipt['effects']=effects
        if args.enemy_stress:
            for event in page.evaluate(READ_ENEMY_STRESS,room):
                tag=(room,event['kind'])
                if tag not in stressed:
                    stressed.add(tag)
                    receipt.setdefault('advancedEnemyEvents',[]).append(event)
                    screenshot(room+'-'+event['kind'])
        if s.get('wave') and s['wave'] not in latest['waves']:
            latest['waves'].append(s['wave'])
        for enemy in enemies:
            if enemy['elite'] and enemy.get('affixes') and enemy['id'] not in encountered:
                latest['elites'].append({'uid':enemy['id'],'affixes':enemy['affixes']})
                encountered.add(enemy['id'])
        boss=next((enemy for enemy in enemies if enemy['boss']),None)
        if boss:
            latest['boss']=boss['kind']
            shot='phase-'+str(boss['phase'])
            if shot not in encountered:
                screenshot(room+'-'+shot)
                encountered.add(shot)
            if (boss.get('collapse') or 0)>0 and 'execution' not in encountered:
                screenshot(room+'-collapse')
                encountered.add('execution')
        if enemies:
            advanced=next((enemy for enemy in enemies if args.enemy_stress and (
                enemy['kind'] in ('vault-summoner','vault-choirmaster') and (room,'summon') not in stressed
                or enemy['kind']=='vault-bombardier' and (room,'detonation') not in stressed)),None)
            if advanced:
                dx,dy=advanced['x']-p['x'],advanced['y']-p['y']
                blast=advanced['kind']=='vault-bombardier'
                tell=(room,advanced['kind'])
                action=advanced.get('action')
                if action and action['phase']=='startup' and (blast or action['kind']=='summon') and tell not in recorded_tells:
                    recorded_tells.add(tell)
                    sprite=page.evaluate("""uid => window.__ASHEN__.art().find(a=>a.uid===uid)?.sprite""",advanced['id'])
                    receipt.setdefault('advancedEnemyTells',[]).append({'room':room,'role':advanced['kind'],
                        'action':action['id'],'texture':sprite['texture'] if sprite else None})
                    screenshot(room+'-'+('bombardier-tell' if blast else 'summoner-tell'))
                if blast and advanced['action'] and advanced['action']['phase']=='startup':
                    keys({'KeyA' if dx>=0 else 'KeyD'})
                else:
                    keys(toward(dx,dy,86 if blast else 328,14))
                if s['hp']<s['maxHp']*.58 and p['flasks'] and not p['cooldowns'].get('heal') and not p['action']:
                    page.keyboard.press('KeyQ')
                page.clock.run_for(advance_ms)
                frames+=1
                continue
            # Retain a live target while its lane remains viable. In a distant
            # pack the closest line can still be entered by ordinary walking.
            target=next((e for e in enemies if e['id']==target_id and abs(e['x']-p['x'])<450),None)
            if not target:
                target=min(enemies,key=lambda e:abs(e['x']-p['x'])+1.7*abs(e['y']-p['y']))
            target_id=target['id']
            dx,dy=target['x']-p['x'],target['y']-p['y']
            caster=args.profession=='elementalist'
            danger=next((e for e in enemies if e['action'] and e['action']['phase']=='startup'
                and 0<e['action']['startup']-e['action']['elapsed']<.11
                and abs(e['x']-p['x'])<(445 if e['action']['kind'] in ('charge','slam','bolt') else 260)
                and abs(e['y']-p['y'])<85),None)
            execute=(target.get('collapse') or 0)>.3
            distance=(72 if execute else 255) if caster else 75
            wanted=toward(dx,dy,distance,13)
            if abs(dx)>18 and dx*p['dir']<0:
                wanted.add('KeyD' if dx>0 else 'KeyA')
            if caster and not execute and danger and abs(dx)<150:
                wanted|=toward(-dx,80 if p['y']<471 else -80,0,0)
                wanted.discard('KeyD' if dx>0 else 'KeyA')
            keys(wanted)
            ready=not p['stagger'] and not p['statuses'].get('down') and not p['statuses'].get('stand')
            if s['hp']<s['maxHp']*.62 and p['flasks'] and not p['cooldowns'].get('heal') and not p['action'] and ready:
                page.keyboard.press('KeyQ')
            elif danger and ready and i-last_dodge>9 and not execute:
                page.keyboard.press('ShiftLeft')
                last_dodge=i
            elif abs(dx)<(490 if caster else 195) and abs(dy)<51:
                if execute and abs(dx)<119 and abs(dy)<28:
                    page.keyboard.press('KeyJ')
                elif (s.get('bloodMoon') or {}).get('finisherReady'):
                    page.keyboard.press('KeyG')
                    last_skill=i
                elif i-last_skill>=5:
                    loadout=s.get('slots') or DEFAULT_SLOTS.get(args.profession,[])
                    if i%2 and not p['action'] and len(loadout)>4 and not p['cooldowns'].get(loadout[4]) and (boss or len(enemies)>=3):
                        page.keyboard.press('KeyG')
                        last_skill=i
                    else:
                        available=next((key for key,name in zip(SKILLS[:4],loadout)
                            if name and not p['cooldowns'].get(name)),None)
                        if available:
                            page.keyboard.press(available)
                            last_skill=i
                if i-last_skill>=3 and i-last_light>=3:
                    page.keyboard.press('KeyJ')
                    last_light=i
        else:
            target_id=None
            wave_ends=EXPECTED_WAVES.get(room)
            seen=len(s['slain'].get(room,[]))
            if wave_ends and seen<wave_ends[-1]:
                keys(set())
            else:
                obj=OBJECTS.get(room)
                pending=obj and not s['events'].get(obj)
                x=910 if pending else 1471
                keys(toward(x-p['x'],448-p['y'],18,15))
                mark=s.get('interaction')
                if mark and (pending and mark['id']==obj or not pending and mark['kind']=='door' and mark.get('open')):
                    keys(set())
                    page.keyboard.press('KeyE')
                    if pending:
                        page.clock.run_for(advance_ms)
                        screenshot(room+'-interact')
                        latest['interaction']=obj
        page.clock.run_for(advance_ms)
        frames+=1
    else:
        screenshot('timeout')
        raise AssertionError('Seven-room run did not finish')
    keys(set())
    assert [r['room'] for r in rooms]==['vault-'+str(i) for i in range(1,8)],rooms
    assert receipt['result']['reason']=='victory' and receipt['result']['visited']==7,receipt['result']
    assert receipt['result']['first'] and receipt['gearItems']>0,receipt
    assert any(e['type']=='phase' and e.get('phase')=='2' for e in receipt.get('bossEvents',[])),receipt
    assert any(e['type']=='kill' for e in receipt.get('bossEvents',[])),receipt
    win_state=page.evaluate(READ_REPLAY)
    record=win_state['records'][args.profession][args.difficulty]
    assert record['runId']==receipt['campaignRunId'],record
    assert record['best']['combo']==receipt['result']['maxCombo'],record
    assert record['best']['damage']==int(receipt['result']['damageTaken']+.5),record
    assert record['best']['tenths']==int(receipt['result']['seconds']*10+.5),record
    clear_sheet=page.locator('.vault-clear-sheet')
    assert clear_sheet.is_visible() and clear_sheet.get_by_role('heading',name='个人纪录').is_visible()
    assert clear_sheet.get_by_text('下趟目标').is_visible()
    sheet_text=clear_sheet.inner_text()
    receipt['personalRecord']=record
    if args.enemy_stress:
        assert {'summon','detonation'}<={event['kind'] for event in receipt.get('advancedEnemyEvents',[])},receipt
    if args.require_specialist_art:
        painted={tell['role'] for tell in receipt.get('advancedEnemyTells',[]) if tell['texture']=='vault:enemy-roles'}
        assert {'vault-summoner','vault-bombardier'}<=painted,receipt.get('advancedEnemyTells')
    if args.require_vault_art:
        assert any(a['id']=='player' and a['texture']=='vault:actors' for a in rooms[0]['actors']),rooms[0]
        assert any(a['id']=='vault-7/chief' and a['texture']=='vault:actors' for a in rooms[-1]['actors']),rooms[-1]
        assert not [warning for warning in console_warnings if '__MISSING' in warning['text']],console_warnings[:8]
    page.clock.resume()
    page.reload(wait_until='networkidle')
    if args.direct:
        assert len(taken)==3 and len(effects)>=1,(taken,effects)
        for row in rooms:
            if row['room'] in ('vault-2','vault-4','vault-6'):assert row.get('squad'),row
            if row['room'] in EXPECTED_WAVES:
                a,b=EXPECTED_WAVES[row['room']]
                assert row['waveCounts']=={'1':a,'2':b-a},row
        assert page.evaluate("localStorage.getItem('ashen_oath_v2')")==story
        receipt['storyUnchanged']=True
        page.locator('#quickVault').click()
        page.locator('#resumeVault').click()
    else:
        page.locator('#continueGame').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Results'")
    loaded=page.evaluate(READ)
    assert loaded['result']==receipt['result'] and loaded['gear']==receipt['gearItems'],loaded
    receipt['persistedResult']=True
    assert clear_sheet.inner_text()==sheet_text
    assert page.evaluate(READ_REPLAY)==win_state
    receipt['persistedPersonalRecord']=True
    retry=page.get_by_role('button',name='再闯地窟')
    assert retry.is_visible() and retry.is_enabled()
    # Reloaded victory must keep the exact result plus the seeded shop and
    # its claim ledger. A free flip still obeys the real effects slider.
    if args.departure_record:
        page.keyboard.press('Escape')
        mute=page.locator('[data-mix=effectsVolume]')
        mute.fill('0')
        page.wait_for_function("window.__ASHEN__.snapshot().campaign.settings.effectsVolume===0")
        page.get_by_role('button',name='关闭面板').click()
        page.wait_for_function("window.__ASHEN__.snapshot().paused===false")
        page.evaluate('readTones()')
        act('[data-flip-card="0"]')
        assert page.evaluate('readTones()')==[]
        page.keyboard.press('Escape')
        page.locator('[data-mix=effectsVolume]').fill('100')
        page.wait_for_function("window.__ASHEN__.snapshot().campaign.settings.effectsVolume===100")
        page.get_by_role('button',name='关闭面板').click()
        page.wait_for_timeout(140)
        page.evaluate('readTones()')
        if receipt['result'].get('secretMerchant'):
            act('[data-secret-offer=vial]')
            merchant=page.locator('[data-secret-offer=vial]')
            assert merchant.is_disabled() and '已售罄' in merchant.inner_text()
            assert page.evaluate('readTones()'), 'Successful reward shares the unmuted Phaser output'
        receipt['rewardAudio']={'effectsZeroVoices':0,'merchantRestored':bool(receipt['result'].get('secretMerchant'))}
        assert page.evaluate("id=>window.__ASHEN__.snapshot().campaign.claims['flip:'+id+':free']===true",receipt['campaignRunId'])
        win_state=page.evaluate(READ_REPLAY)
    if args.touch:receipt['touchRetry']=target_size(retry)
    if args.departure_record:
        act('#returnTown')
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        if args.touch:page.get_by_role('button',name='舆图',exact=True).tap()
        else:page.keyboard.press('Tab')
        act('#showDelves')
        page.locator('[data-mode=dungeon]').wait_for()
        page.locator('#delve-difficulty').select_option(args.difficulty)
        destination=page.locator('[data-departure-record=recorded]')
        assert destination.locator('dd').all_inner_texts()==[
            f"{record['best']['tenths']//600}:{record['best']['tenths']//10%60:02d}.{record['best']['tenths']%10}",
            str(record['best']['combo']),str(record['best']['damage'])]
        screenshot('historic-record')
        alternate='standard' if args.difficulty!='standard' else 'challenge'
        page.locator('#delve-difficulty').select_option(alternate)
        assert page.locator('[data-departure-record=new]').is_visible()
        page.locator('#delve-difficulty').select_option(args.difficulty)
        if args.touch:receipt['touchEmbark']=target_size(page.locator('#enterDelve'))
        act('#enterDelve')
    elif args.scouted_replay is not None:
        scouts=page.locator('[data-vault-replay-patrol]')
        assert scouts.count()==2
        choices=[scouts.nth(i).inner_text() for i in range(2)]
        assert len(set(choices))==2
        opt=scouts.nth(args.scouted_replay)
        patrol=int(opt.get_attribute('data-vault-replay-patrol'))
        if args.touch:opt.tap()
        else:opt.click()
        assert opt.get_attribute('aria-pressed')=='true'
        assert page.locator('[data-vault-replay-hint]').inner_text()
        receipt['scout']={'titles':choices,'chosen':patrol,'title':choices[args.scouted_replay]}
        screenshot('scout-choice')
        if args.touch:retry.tap()
        else:retry.click()
    elif args.touch:retry.tap()
    else:retry.click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    replay=page.evaluate(READ_REPLAY)
    if args.scouted_replay is not None:
        assert page.evaluate("window.__ASHEN__.snapshot().campaign.run.delve.patrol")==receipt['scout']['chosen']
    assert replay['room']=='vault-1' and replay['result'] is None,replay
    assert replay['id']!=win_state['id'] and replay['seed']!=win_state['seed'],replay
    for key in ('difficulty','profession','rewards','records'):
        assert replay[key]==win_state[key],key
    assert replay['earned']=={'xp':0,'runes':0,'sp':0,'drops':{}},replay['earned']
    if args.direct:
        assert page.evaluate("localStorage.getItem('ashen_oath_v2')")==story
    receipt['replay']={key:replay[key] for key in ('id','seed','room','profession','difficulty')}
    screenshot('replay-entry')
    assert not page_errors and not missing,(page_errors,missing)
    assert not [m for m in console_warnings if m['type']=='error'
        and not m['location']['url'].endswith('/favicon.ico')],console_warnings
    context.close()


receipt={'viewport':list(map(int,args.viewport.split('x'))),'input':'public React controls and native keyboard, no save fixture'}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
        run(browser,receipt)
        browser.close()
except BaseException as error:
    receipt['failure']=str(error)
    raise
finally:
    (args.output/'receipt.json').write_text(json.dumps(receipt,indent=2,ensure_ascii=False)+'\n')
