"""Paired real key presses against production builds, in fresh headless contexts.
No previous browser profile, save, state injection, or game commands are used.
--before/--after point to Vite build outputs, --raw is a temporary directory.
"""
import argparse, contextlib, functools, json, os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
ap=argparse.ArgumentParser(description=__doc__)
for key in ('before','after','out','raw'):
    ap.add_argument('--'+key,type=Path,required=True)
ap.add_argument('--chromium')
args=ap.parse_args()
for out in (args.out,args.raw): out.mkdir(parents=True,exist_ok=True)

@contextlib.contextmanager
def serve(folder):
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self,path):
            base=Path(super().translate_path(path))
            rel=base.relative_to(folder)
            return str((ROOT if rel.parts[:1]==('assets',) else folder)/rel)
        def log_message(self,*args): pass
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=folder))
    assert server.server_port>5300
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try: yield f'http://127.0.0.1:{server.server_port}/'
    finally: server.shutdown();server.server_close()

READ="""(move)=>{
const api=window.__ASHEN__,{combat:s}=api.snapshot(),p=s.player,a=p.action;
const ge=api.art().find(it=>it.uid===p.uid)?.geometry;
return {time:s.time,action:a?.id,phase:a?.phase,age:a?.elapsed,hp:p.hp,
        p:[p.x,p.y,p.z,p.dir],cel:ge?.texture+':'+ge?.frame,
        art:ge?{hand:ge.hand,tip:ge.tip,emit:ge.emit}:null,
        enemies:s.enemies.map(e=>({id:e.uid,hp:e.hp,z:e.z,pose:e.pose,x:e.x,y:e.y})),
        hits:api.events().filter(e=>e.type==='hit'&&e.actorId==='player'&&e.moveId===move&&!e.data?.secondary)
                         .map(e=>[e.id,e.time,e.targetId,e.amount,e.x,e.y,e.z]),
        casts:api.events().filter(e=>e.actorId==='player'&&e.moveId===move&&['action','projectile','zone'].includes(e.type))
                          .map(e=>[e.type,e.phase,e.time,e.x,e.y,e.z]),
        stop:s.hitstop,ball:s.projectiles.filter(b=>b.owner===p.uid&&b.kind==='wave').map(b=>[b.id,b.x,b.y,b.z,b.life,b.duration]),
        field:s.zones.filter(z=>z.owner===p.uid&&z.kind==='pillar').map(z=>[z.id,z.x,z.y,z.active,z.life,z.progress,z.ignitionFrom]),
        errors:undefined};}"""

def entry(browser,url,job,errors):
    ctx=browser.new_context(viewport={'width':1280,'height':720},device_scale_factor=1)
    page=ctx.new_page()
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    page.clock.install()
    page.goto(url,wait_until='networkidle')
    if page.locator('.fatal-message').count():
        raise AssertionError((page.locator('.fatal-message').inner_text(),errors))
    page.get_by_role('button',name='进入演武场',exact=False).click(timeout=6000)
    page.locator(f'[data-practice-class="{job}"]').click()
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training' && !!window.__ASHEN__.snapshot().combat")
    page.clock.pause_at(page.evaluate("Date.now()")+120)
    # Align to a common simulation tick. Time spent loading the role atlas
    # before “scene ready” is not combat time and can vary by one display frame.
    for i in range(160):
        now=page.evaluate("window.__ASHEN__.snapshot().combat.time")
        if now>=.60-.0001:break
        page.clock.run_for(5)
    return ctx,page

def cast(browser,url,side,job):
    errors=[];ctx,page=entry(browser,url,job,errors)
    move='reed_wave' if job=='swordsman' else 'hearth_pillar'
    slot=page.evaluate("o=>{const {campaign:c}=window.__ASHEN__.snapshot();return c.books[c.classId].equipped.indexOf(o)}",move)
    assert 0<=slot<=3,(job,slot)
    # The furnace plants 240 px ahead without a target at the distant
    # initial spawn. Step into actual cast range, identically for both builds.
    if job=='mage':
        page.keyboard.down('KeyD');page.clock.run_for(450);page.keyboard.up('KeyD')
        page.clock.run_for(90)
    page.keyboard.press(['KeyU','KeyI','KeyO','KeyP'][slot])
    states=[];picked=[]
    for i in range(93):
        page.clock.run_for(17)
        s=page.evaluate(READ,move)
        if i==0:init=s
        states.append(s)
        if i in [1,9,16,25,49,85]:
            page.screenshot(path=args.raw/f'{side}-{job}-{i}.jpg',type='jpeg',quality=95)
            picked.append(i)
    events=states[-1]['casts'];hp={e['id']:e['hp'] for e in init['enemies']}
    do=[e for e in events if e[0:2]==['action','start']]
    rel=[e for e in events if e[0:2]==(['projectile','release'] if job=='swordsman' else ['zone','mark'])]
    assert do and rel and rel[0][2]>do[0][2],(job,do,rel)
    shots=[b for s in states for b in s['ball']]; fields=[z for s in states for z in s['field']]
    if job=='mage':
        assert len({(z[1],z[2]) for z in fields})==1
        assert any(not z[3] for z in fields) and any(z[3] for z in fields)
    else:
        assert max(b[1] for b in shots)-min(b[1] for b in shots)>250
    assert states[-1]['hits'],(job,'no real contact',init,states[-1])
    assert any(e['hp']<hp[e['id']] for e in states[-1]['enemies'])
    renderer=page.evaluate("window.__ASHEN__.renderer()")
    ctx.close()
    return {'key':['U','I','O','P'][slot],'move':move,'relative':{
     'releaseMs':round((rel[0][2]-do[0][2])*1000,1),
     'firstHitMs':round((states[-1]['hits'][0][1]-do[0][2])*1000,1)},
      'hits':states[-1]['hits'],'label':'real input in independent training room, isolated origin',
      'startingHP':hp,'endingHP':{e['id']:e['hp'] for e in states[-1]['enemies']},
      'travelPx':round(max(b[1] for b in shots)-min(b[1] for b in shots),1) if shots else None,
      'groundPoint':fields[0][1:3] if fields else None,
      'captured':[{**{'frame':i},**{k:states[i].get(k) for k in ('p','phase','cel','ball','field','stop')}} for i in picked],
      'errors':errors,'renderer':renderer}

def chain(browser,url,side):
    errors=[];ctx,page=entry(browser,url,'swordsman',errors)
    # Leave room for the whole blade on screen. The three enemies start
    # east; sidestep up, take a short left-facing step and swing away.
    page.keyboard.down('KeyD');page.clock.run_for(530);page.keyboard.up('KeyD')
    page.keyboard.down('KeyW');page.clock.run_for(345);page.keyboard.up('KeyW')
    page.keyboard.down('KeyA');page.clock.run_for(52);page.keyboard.up('KeyA')
    page.clock.run_for(130)
    shots=[];keys=[];cels=[]
    for k in range(1,7):
        page.keyboard.press('KeyJ')
        seen=[];was=False
        for i in range(31):
            page.clock.run_for(17)
            state=page.evaluate(READ,'ground_'+str(k))
            if state.get('action')!=f'ground_{k}':
                if was:break
                continue
            was=True
            if state['phase']=='active' and 'active' not in seen:
                page.screenshot(path=args.raw/f'{side}-chain-{k}.jpg',type='jpeg',quality=95)
                shots.append(k)
            if state['phase'] not in seen:seen.append(state['phase'])
            keys.append(state['action']);cels.append((k,state['phase'],state['cel']))
            assert not state['hits'] and state['stop']==0,(side,k,state)
        assert seen==['startup','active','recovery'],(k,seen)
    assert shots==list(range(1,7)),shots
    ctx.close()
    return {'phases':'startup → active → recovery for every J; no positive contacts/hitstop while facing empty ground',
      'contactCels':[list(dict.fromkeys(c for n,p,c in cels if n==k and p=='active')) for k in shots],
      'errors':errors}

def plate(title,filename,cell,images,labels,crop,columns):
    w,h=cell; rows=(len(images)+columns-1)//columns;sheet=Image.new('RGB',(w*columns,38+(h+24)*rows),'#181b21')
    draw=ImageDraw.Draw(sheet)
    f='/System/Library/Fonts/Helvetica.ttc'
    ff=ImageFont.truetype(f,18) if os.path.exists(f) else ImageFont.load_default()
    draw.text((8,6),title,'#e9e1d9',font=ff)
    for i,(img,label) in enumerate(zip(images,labels)):
        xx=(i%columns)*w;yy=38+(i//columns)*(h+24)
        with Image.open(args.raw/img) as pic:sheet.paste(pic.crop(crop).resize((w,h),Image.Resampling.LANCZOS),(xx,yy))
        draw.text((xx+6,yy+h+1),label,'#eee1c8',font=ff)
    sheet.save(args.out/filename,quality=84,method=4)

def closeups():
    # Crops are the same in both rows; the timing is the input frame, never
    # selected independently to flatter one build.
    sheet=Image.new('RGB',(1320,502),'#181b21');draw=ImageDraw.Draw(sheet)
    ff=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',18) if Path('/System/Library/Fonts/Helvetica.ttc').exists() else ImageFont.load_default()
    cases=[('swordsman',16,(193,282,523,484),'wave in flight'),('swordsman',25,(334,268,664,470),'confirmed contact'),
           ('mage',25,(362,270,692,472),'real furnace pulse'),('mage',49,(362,216,692,418),'live rising plume')]
    draw.text((8,6),'Ashen Oath | close combat / matched 1:1 pixel crops',font=ff,fill='#f2e9dc')
    for row,side in enumerate(('before','after')):
        for col,(role,n,box,label) in enumerate(cases):
            yy=35+row*231;xx=330*col
            with Image.open(args.raw/f'{side}-{role}-{n}.jpg') as src:sheet.paste(src.crop(box),(xx,yy))
            draw.text((xx+7,yy+204),side+'  /  '+label,font=ff,fill='#e7d5b6')
    sheet.save(args.out/'contact-detail-AB.webp',quality=88,method=4)

report={}
with sync_playwright() as pw:
    def launch():
        return pw.chromium.launch(headless=True,executable_path=args.chromium,args=['--disable-background-timer-throttling','--enable-unsafe-swiftshader'])
    for side,folder in [('before',args.before),('after',args.after)]:
        with serve(folder.resolve()) as url:
            report[side]={}
            for job in ('swordsman','mage'):
                browser=launch()
                try:report[side][job]=cast(browser,url,side,job)
                finally:browser.close()
                print(side,job,report[side][job]['relative'],flush=True)
            browser=launch()
            try:report[side]['whiffChain']=chain(browser,url,side)
            finally:browser.close()
            print(side,'J1..6 complete',flush=True)
for side in report:
    assert not any(x['errors'] for x in report[side].values()),report
for job in ('swordsman','mage'):
    left=report['before'][job];right=report['after'][job]
    assert left['endingHP']==right['endingHP'] and [e[2:4] for e in left['hits']]==[e[2:4] for e in right['hits']]
    assert all(abs(left['relative'][k]-right['relative'][k])<=17 for k in left['relative'])
    name='Reed Wave' if job=='swordsman' else 'Hearth Pillar'
    order=[(side,n) for side in ('before','after') for n in (1,9,16,25,49,85)]
    plate(name+' | actual skill input, matched frame numbers',job+'-AB.webp',(320,176),
          [f'{s}-{job}-{n}.jpg' for s,n in order],[f'{s}  +{17*(n+1)} ms' for s,n in order],(100,154,1000,649),6)
order=[(side,n) for side in ('before','after') for n in range(1,7)]
plate('Sword chain | first live active cel, empty lane','chain-AB.webp',(268,198),
      [f'{s}-chain-{n}.jpg' for s,n in order],[f'{s}  J{n}' for s,n in order],(0,160,580,589),6)
closeups()
(args.out/'browser-receipt.json').write_text(json.dumps(report,indent=2)+'\n')
