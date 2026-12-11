"""Earn wave nine through normal play. Measure it in a fresh, real-time browser context."""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--chromium',required=True)
cli.add_argument('--out',type=Path,required=True)
cli.add_argument('--expect-build')
args=cli.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
origin='http://localhost:8080/'
log=dict(waves=[],errors=[])
read="""()=>{const s=window.__ASHEN__.snapshot(),c=s.combat;
 return {room:s.campaign?.run?.room,scene:s.scene,p:c?.player,moon:c?.bloodMoon?.finisherReady,
 enemies:c?.enemies.filter(e=>!e.dead).map(e=>({id:e.uid,x:e.x,y:e.y,hp:e.hp,attack:e.action,
 execute:e.statuses.bossCollapse})),door:s.interaction?.kind==='door'&&s.interaction.open}
}"""
def opened(page):
    page.on('pageerror',lambda e:log['errors'].append(str(e)))
    page.on('response',lambda r:log['errors'].append([r.status,r.url]) if r.status>=400 else None)
    page.goto(origin,wait_until='networkidle')
    build=page.locator('[data-running-build]').get_attribute('data-running-build')
    if args.expect_build:assert build==args.expect_build,build
    log['build']=build

def qualify(browser):
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page()
    opened(page)
    page.locator('#newGame').click()
    page.locator('[data-class=elementalist]').click()
    page.locator('[data-difficulty=explore]').click()
    page.locator('#beginJourney').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    page.keyboard.press('Tab')
    page.locator('#showDelves').click()
    page.locator('[data-mode=endless]').click()
    page.locator('#enterDelve').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()')+160)
    held=set()
    def keys(want):
        for key in held-want:page.keyboard.up(key)
        for key in want-held:page.keyboard.down(key)
        held.clear();held.update(want)
    slots={'KeyU':'elementalist_orb','KeyI':'elementalist_spike','KeyO':'elementalist_thunder','KeyP':'elementalist_well'}
    skill=light=dodge=-60
    previous=focus=None
    rested=False
    for i in range(4200):
        s=page.evaluate(read)
        if s['scene']=='Results' or s.get('p') and s['p']['hp']<=0:
            raise AssertionError(('Defeat',s.get('room')))
        if s['scene']!='Dungeon' or not s.get('p'):
            keys(set());page.clock.run_for(83);continue
        p=s['p'];es=s['enemies']
        if previous!=s['room']:
            previous=s['room']
            log['waves'].append([previous,p['hp'],len(es)])
            print(log['waves'][-1],flush=True)
        if previous=='wave-9' and len(es)>=11:
            keys(set())
            # Transfer only this run's unmodified, in-memory browser storage.
            # The timed page never inherits the qualification clock.
            saved=ctx.storage_state()
            ctx.close()
            return saved
        if es:
            a=next((e for e in es if e['id']==focus and abs(e['x']-p['x'])<450),None)
            if not a:a=min(es,key=lambda e:abs(e['x']-p['x'])+1.7*abs(e['y']-p['y']))
            focus=a['id']
            dx=a['x']-p['x'];dy=a['y']-p['y']
            execute=(a.get('execute') or 0)>.3
            danger=any(e['attack'] and e['attack']['phase']=='startup'
                       and 0<e['attack']['startup']-e['attack']['elapsed']<.11
                       and abs(e['x']-p['x'])<(445 if e['attack']['kind'] in ('charge','slam','bolt') else 260)
                       and abs(e['y']-p['y'])<85 for e in es)
            want=set()
            if abs(dx)>(72 if execute else 255) or abs(dx)>18 and dx*p['dir']<0:want.add('KeyD' if dx>0 else 'KeyA')
            if abs(dy)>13:want.add('KeyS' if dy>0 else 'KeyW')
            if not execute and danger and abs(dx)<150:
                want={'KeyA' if dx>0 else 'KeyD','KeyS' if p['y']<471 else 'KeyW'}
            keys(want)
            ready=not p['stagger'] and not p['statuses'].get('down') and not p['statuses'].get('stand')
            if p['hp']<p['maxHp']*.62 and p['flasks'] and not p['cooldowns'].get('heal') and not p['action'] and ready:
                page.keyboard.press('KeyQ')
            elif danger and ready and i-dodge>9 and not execute:
                page.keyboard.press('ShiftLeft');dodge=i
            elif abs(dx)<490 and abs(dy)<51:
                if execute and abs(dx)<119 and abs(dy)<28:page.keyboard.press('KeyJ')
                elif s.get('moon'):
                    page.keyboard.press('KeyG');skill=i
                elif i-skill>=5:
                    key=next((k for k,name in slots.items() if not p['cooldowns'].get(name)),None)
                    if not p['action'] and not p['cooldowns'].get('elementalist_awakening') and len(es)>=3:key='KeyG'
                    if key:page.keyboard.press(key);skill=i
                    elif i-light>=2:page.keyboard.press('KeyJ');light=i
                elif i-light>=2:page.keyboard.press('KeyJ');light=i
        else:
            if previous=='wave-8' and not rested:
                keys(set())
                page.clock.run_for(32000)
                rested=True
                continue
            keys(({'KeyD'} if p['x']<1452 else set())|({'KeyW' if p['y']>448 else 'KeyS'} if abs(p['y']-448)>13 else set()))
            if s['door']:keys(set());page.keyboard.press('KeyE')
        page.clock.run_for(83)
    raise AssertionError('Could not enter wave nine')

def measure(browser,earned):
    ctx=browser.new_context(viewport={'width':1280,'height':720},storage_state=earned)
    p=ctx.new_page()
    opened(p)
    p.locator('#continueGame').click()
    p.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    s=p.evaluate(read)
    assert s['room']=='wave-9' and len(s['enemies'])==11,(s['room'],len(s['enemies']))
    log['renderer']=p.evaluate('window.__ASHEN__.renderer()')
    rec=p.evaluate_handle("""()=>{const p={active:true,frames:[],draws:0};let last;
      for(const ctor of [WebGL2RenderingContext,WebGLRenderingContext]){
        const proto=ctor.prototype;
        for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
          if(!Object.hasOwn(proto,name))continue;
          const submit=proto[name];
          proto[name]=function(...args){p.draws++;return submit.apply(this,args)};
        }
      }
      function step(t){
        const c=window.__ASHEN__.snapshot().combat;
        if(!p.active||!c)return;
        const live=c.enemies.filter(e=>!e.dead);
        if(last)p.frames.push([t-last,live.length,Math.min(...live.map(e=>e.x)),Math.max(...live.map(e=>e.x)),c.player.x,c.player.hp,c.time,p.draws,c.awakening?.age]);
        p.draws=0;
        last=t; requestAnimationFrame(step)
      }
      requestAnimationFrame(step);return p
    }""")
    p.keyboard.down('KeyD')
    p.wait_for_timeout(830)
    p.keyboard.up('KeyD')
    p.wait_for_function("window.__ASHEN__.snapshot().combat.enemies.filter(e=>!e.dead).length>=12",timeout=9500)
    log['sprites']=p.evaluate("""window.__ASHEN__.art().filter(a=>a.uid!=='player'&&a.sprite?.visible)
        .map(a=>[a.uid,a.sprite.texture,Math.round(a.sprite.x),Math.round(a.sprite.y)])""")
    assert len(log['sprites'])>=12 and all(0<=x<=1280 and 0<=y<=720 for _,_,x,y in log['sprites'])
    p.wait_for_function("()=>{let p=window.__ASHEN__.snapshot().combat.player;return p.stagger<=0&&!p.action}",timeout=2000)
    p.keyboard.press('KeyG',delay=22)
    p.wait_for_function("window.__ASHEN__.snapshot().combat.awakening?.age>1.46",timeout=3200)
    p.wait_for_timeout(210)
    for k in ('KeyP','KeyO','KeyI','KeyU','KeyJ','KeyJ'):
        p.keyboard.press(k,delay=23);p.wait_for_timeout(192)
    p.wait_for_timeout(470)
    frame=rec.evaluate('p=>{p.active=false;return p.frames}')
    p.screenshot(path=args.out/'crowd.jpg',type='jpeg',quality=90)
    (args.out/'crowd-frames.json').write_text(json.dumps(frame))
    log['diagnostics']=p.evaluate('window.__ASHEN__.performance()')
    log['events']=p.evaluate("""window.__ASHEN__.events().filter(e=>e.kind==='summon'&&e.phase==='arrive'||e.type==='kill'||e.actorId==='player'&&e.type==='action'&&e.phase==='start')""")
    for key,rows in [('play',frame),('twelve',[r for r in frame if r[1]>=12]),
                     ('simultaneous',[r for r in frame if r[1]>=12 and r[8] is not None])]:
        ms=sorted(r[0] for r in rows)
        assert len(ms)>=20,(key,len(ms))
        log[key]=dict(drawsMax=max(r[7] for r in rows),frames=len(ms),fps=round(1000/statistics.mean(ms),2),
                      max=round(max(ms),2),p99=round(ms[round(.99*(len(ms)-1))],2),over20=sum(v>20 for v in ms))
        print(key,log[key],flush=True)
    assert any(e['kind']=='summon' for e in log['events'] if 'kind' in e)
    assert not log['errors']
    ctx.close()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
        log['browser']=b.version
        measure(b,qualify(b))
        b.close()
finally:
    (args.out/'crowd.json').write_text(json.dumps(log,indent=2,ensure_ascii=False))
