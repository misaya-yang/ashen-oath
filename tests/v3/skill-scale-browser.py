"""Measure and photograph normal attacks and arts against the first eight enemies, using the public game UI."""
from pathlib import Path
from urllib.parse import urlparse, unquote
import argparse,json
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--archive',type=Path)
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--chromium',required=True)
parser.add_argument('--expect-build',required=True)
parser.add_argument('--job',action='append')
parser.add_argument('--keys',default='JUIOP123')
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
origin='http://localhost:8080/'
jobs=('elementalist','swordsman','mage','priest','guardian','assassin','paladin')
states="""() => {const api=window.__ASHEN__,s=api.snapshot(),c=s.combat;
return {room:s.campaign.run.room,t:c.time,x:c.player.x,y:c.player.y,hp:c.player.hp,act:c.player.action?.id,
visible:c.enemies.filter(a=>!a.dead).length,events:api.events().filter(e=>e.actorId==='player'&&['action','zone','hit','projectile'].includes(e.type))}}"""
def run(browser,job,key):
    page=browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    page.on('console',lambda msg:errors.append(msg.text) if msg.type in ('error','warning') else None)
    if args.archive:
        def serve(route):
            path=unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
            file=args.archive/path if path.startswith('assets/') else args.archive/'build'/path
            if file.is_file():route.fulfill(path=file)
            else:route.fulfill(status=404,body='missing')
        page.route(origin+'**',serve)
    page.goto(origin,wait_until='networkidle')
    assert page.url==origin and '烬誓' in page.title()
    build=page.locator('[data-running-build]').get_attribute('data-running-build')
    assert build==args.expect_build
    page.locator('#quickVault').click()
    page.locator('[data-class="'+job+'"]').click()
    page.locator('[data-difficulty=standard]').click()
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()')+120)
    page.locator('#beginVault').click(force=True)
    for _ in range(180):
        page.clock.run_for(17)
        if page.evaluate("()=>{const s=window.__ASHEN__.snapshot();return s.scene==='Dungeon'&&s.combat?.enemies.length&&!s.paused}"):break
    folder=args.output/job
    folder.mkdir(exist_ok=True)
    before=page.evaluate(states)
    assert before['room']=='vault-1' and before['visible']==8,(job,key,before)
    if job not in ('mage','elementalist'):
        page.keyboard.down('KeyD')
        page.clock.run_for(233)
        page.keyboard.up('KeyD')
    page.keyboard.press(('Key' if key.isalpha() else 'Digit')+key)
    shots=[]
    previous=0
    for delay in [150,250,383,517,717,950]:
        page.clock.run_for(delay-previous)
        previous=delay
        s=page.evaluate(states)
        file=key+'-'+str(delay)+'.jpg'
        page.screenshot(path=folder/file,type='jpeg',quality=91)
        shots.append(dict(file=file,t=s['t'],x=s['x'],move=s.get('act'),count=s['visible']))
    page.clock.run_for(280)
    now=page.evaluate(states)
    starts=[e for e in now['events'] if e.get('phase')=='start' and e['type']=='action']
    assert starts,(job,key,now)
    hits=[e for e in now['events'] if e['type']=='hit']
    data=dict(build=build,title=page.title(),url=page.url,job=job,key=key,move=starts[0].get('moveId'),
              hits=len(hits),targets=len({e['targetId'] for e in hits}),shots=shots,errors=errors,events=now['events'])
    (folder/(key+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2))
    print(job,key,data['move'],data['hits'],data['targets'],errors,flush=True)
    assert not errors and not page.locator('.fatal-message').count()
    page.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal'])
    for job in args.job or jobs:
        for key in args.keys:run(b,job,key)
    b.close()
