"""Capture seven native casts and awakenings from two shipping bundles, using isolated Chrome profiles.
Read the live Phaser display list via Chromium's debugger scope. No game command, injected fixture,
or modified simulation. Temporary frame output can be discarded after assembling the contact sheets.
"""
import argparse, json
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
CASES = {'swordsman': ('KeyU', 'reed_wave', 'oath_wake'), 'mage': ('KeyU', 'hearth_pillar', 'falling_sun'),
         'paladin': ('KeyU', 'paladin_rise', 'paladin_awakening'), 'assassin': ('KeyU', 'assassin_rise', 'assassin_awakening'),
         'guardian': ('KeyI', 'guardian_wall', 'guardian_awakening'), 'priest': ('KeyI', 'priest_hook', 'priest_awakening'),
         'elementalist': ('KeyI', 'elementalist_spike', 'elementalist_awakening')}
LABELS = {'swordsman':'剑士 · 一线潮', 'mage':'法师 · 引炉柱', 'paladin':'圣骑 · 举誓裂刃', 'assassin':'刺客 · 影牙挑空',
          'guardian':'守卫 · 刻光壁垒', 'priest':'祭司 · 狱链回拽', 'elementalist':'元素师 · 冰墓棱阵'}
ap=argparse.ArgumentParser(description=__doc__)
for k in ('before','after','output','scratch'):
    ap.add_argument('--'+k,required=True,type=Path)
ap.add_argument('--chromium',required=True)
ap.add_argument('--role',choices=CASES,action='append')
ap.add_argument('--render-only',action='store_true',help='Rebuild contact sheets from the unmodified captured frames and receipts')
args=ap.parse_args()
roles=args.role or list(CASES)
args.output.mkdir(parents=True,exist_ok=True);args.scratch.mkdir(parents=True,exist_ok=True)

def serve(folder, legacy):
    # The frozen bundle uses the existing canonical asset directory. Remove
    # only the newly registered role sheets from its catalogue to reproduce boot.
    original=json.loads((ROOT/'assets/manifest-v2.json').read_text())
    original['files']=[f for f in original['files'] if not f['key'].startswith('role-ink:')]
    baseline_manifest=(json.dumps(original,ensure_ascii=False,indent=2)+'\n').encode()
    class Handler(SimpleHTTPRequestHandler):
        def do_GET(self):
            if legacy and urlparse(self.path).path=='/assets/manifest-v2.json':
                self.send_response(200);self.send_header('content-type','application/json')
                self.send_header('Content-Length',str(len(baseline_manifest)));self.end_headers()
                self.wfile.write(baseline_manifest);return
            return super().do_GET()
        def translate_path(self,path):
            rel=Path(super().translate_path(path)).relative_to(folder)
            return str((ROOT if rel.parts[:1]==('assets',) else folder)/rel)
        def log_message(self,*_):pass
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=folder))
    srv.handle_error=lambda *_:None
    Thread(target=srv.serve_forever,daemon=True).start()
    return srv

def get_game(cdp):
    reply=cdp.send('Runtime.evaluate',{'expression':'window.__ASHEN__.renderer'})['result']
    get=lambda ref:cdp.send('Runtime.getProperties',{'objectId':ref,'ownProperties':True})
    scopes=next(p['value']['objectId'] for p in get(reply['objectId'])['internalProperties'] if p['name']=='[[Scopes]]')
    for row in get(scopes)['result']:
        v=row.get('value',{})
        if 'Closure' not in v.get('description',''):continue
        for item in get(v['objectId'])['result']:
            obj=item.get('value',{}).get('objectId')
            if obj and cdp.send('Runtime.callFunctionOn',{'objectId':obj,'functionDeclaration':
              'function(){return !!(this.scene?.getScene && this.loop && this.renderer && this.canvas)}',
              'returnByValue':True}).get('result',{}).get('value'):return obj
    raise AssertionError('Cannot inspect live Phaser game')

READ="""function(){
  const sc=this.scene.getScene('Training'), all=sc.children.list.filter(o=>o.name==='skill:painted-beat');
  const cam=sc.cameras.main;
  return {pool:all.length,ink:all.filter(o=>o.visible&&o.alpha>.05).map(o=>({k:o.texture.key,f:o.frame.name,
    a:+o.alpha.toFixed(3),sx:Math.round((o.x-cam.scrollX-cam.width*.5)*cam.zoom+cam.width*.5),
    sy:Math.round((o.y-cam.scrollY-cam.height*.5)*cam.zoom+cam.height*.5)}))};
}"""
def run(browser,srv,side,job,reference=None):
    key,move,ult=CASES[job]
    ctx=browser.new_context(viewport={'width':1280,'height':720})
    page=ctx.new_page();errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r: errors.append(f'{r.status}: {r.url}') if r.status>=400 else None)
    page.on('request',lambda r:requests.append(r.url.rsplit('/',1)[-1]) if '/overhaul/role-ink/' in r.url else None)
    page.clock.install()
    page.goto(f'http://127.0.0.1:{srv.server_port}',wait_until='networkidle')
    tag=page.locator('[data-running-build]').get_attribute('data-running-build')
    assert not requests,(side,job,'global loading',requests)
    page.get_by_role('button',name='进入演武场',exact=False).click()
    page.locator('[data-practice-class="'+job+'"]').click()
    page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training'&&!!window.__ASHEN__.snapshot().combat")
    keys=preset_keys(page)
    page.clock.pause_at(page.evaluate('Date.now()')+120)
    assert page.evaluate('window.__ASHEN__.renderer().webgl')
    cdp=ctx.new_cdp_session(page);game=get_game(cdp)
    def read():
        return cdp.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':READ,'returnByValue':True})['result']['value']
    def snap(label):page.screenshot(path=args.scratch/f'{side}-{job}-{label}.png')
    def shot(label,inp,elapsed):
        snap(label)
        return {'msAfterInput':elapsed,'ink':inp['ink']}
    expected='role-ink:'+job
    assets=page.evaluate("window.__ASHEN__.textures().images.filter(t=>t.key.startsWith('role-ink:'))")
    if side=='after':assert requests==[job+'.webp'] and [t['key'] for t in assets]==[expected],(job,requests,assets)
    else:assert not requests and not assets,(job,requests,assets)
    page.keyboard.press(key)
    poses=[];elapsed=0
    if reference:goal=reference['ordinary'][0]['msAfterInput'];page.clock.run_for(goal);elapsed=goal
    else:
        # First strong, visible native stroke; the comparison uses the SAME
        # timestamps for the old build, not separately cherry-picked peaks.
        for _ in range(70):
            page.clock.run_for(17);elapsed+=17
            if any(i['k']==expected and i['a']>.50 for i in read()['ink']):break
        else:raise AssertionError((job,move,'no active stroke',read(),page.evaluate("window.__ASHEN__.events().filter(e=>e.actorId==='player').map(e=>[e.type,e.phase,e.moveId])")))
    for idx,t in enumerate((elapsed,elapsed+51,elapsed+119)):
        if t>elapsed: page.clock.run_for(t-elapsed);elapsed=t
        frame=read()
        assert frame['pool']==40
        poses.append(shot('normal'+str(idx),frame,elapsed))
    # Clear this cast on both traces before the native awakening.
    page.clock.run_for(1400-elapsed)
    page.keyboard.press(keys.awakening)
    wakes=[];elapsed=0
    for idx,t in enumerate((790,925,1095)):
        page.clock.run_for(t-elapsed);elapsed=t
        frame=read()
        assert frame['pool']==40
        wakes.append(shot('wake'+str(idx),frame,elapsed))
    page.clock.run_for(1000)
    log=page.evaluate("window.__ASHEN__.events().filter(e=>e.actorId==='player').map(e=>[e.type,e.moveId,e.kind,e.phase])")
    assert any(e[0]=='action' and e[1]==move and e[3]=='strike' for e in log),(job,move,log)
    phases=[e[3] for e in log if e[0]=='action' and e[1]==ult and e[2]=='awakening']
    assert phases==['formation']+['volley']*4+['finisher','dissolve'],(job,phases)
    if side=='after':
        assert any(i['k']==expected for f in poses for i in f['ink']),(job,'cast',poses)
        assert any(i['k']==expected for f in wakes for i in f['ink']),(job,'volley',wakes)
    assert not errors,(side,job,errors)
    ctx.close()
    return {'build':tag,'role':job,'ordinaryMove':move,'key':key,'awakening':ult,'phases':phases,'ordinary':poses,
            'wake':wakes,'assets':assets,'pool':40,'requests':requests,'errors':errors}

def contact(report,kind):
    allroles=list(report['after']); w,h=300,190;top=28; labels=40
    sheet=Image.new('RGB',(w*4,h*len(allroles)+top),(17,20,29)); d=ImageDraw.Draw(sheet)
    try:font=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',15)
    except OSError:font=ImageFont.load_default()
    for col,title in enumerate(('改前 · 初段','改后 · 初段','改前 · 后段','改后 · 后段')):d.text((col*w+8,4),title,font=font,fill='#efe2bf')
    for row,job in enumerate(allroles):
        series=report['after'][job]['ordinary' if kind=='normal' else 'wake']
        for col,(side,idx) in enumerate((('before',0),('after',0),('before',2),('after',2))):
            active=[x for x in series[idx]['ink'] if x['k']=='role-ink:'+job]
            xy=max(active,key=lambda x:x['a']) if active else dict(sx=390,sy=340)
            # Identical spatial crop for the old/new frame, including the wielder.
            x=max(0,min(1280-640,(xy['sx']+220)//2-320));y=max(88,min(720-336,xy['sy']-168))
            with Image.open(args.scratch/f'{side}-{job}-{kind}{idx}.png') as full:
                tile=full.crop((x,y,x+640,y+336)).resize((w,h-labels),Image.Resampling.LANCZOS)
                sheet.paste(tile,(col*w,top+row*h))
            d.text((col*w+7,top+row*h+h-labels+6),f"{LABELS[job] if kind=='normal' else LABELS[job].split(' · ')[0]+' · 觉醒'}  +{series[idx]['msAfterInput']} ms",font=font,fill='#e3ddcb')
    sheet.save(args.output/('ordinary-A-B.webp' if kind=='normal' else 'awakening-A-B.webp'), quality=85, method=4)

if args.render_only:
    saved=json.loads((args.output/'live-role-ink.json').read_text());contact(saved,'normal');contact(saved,'wake');raise SystemExit(0)

servers={'before':serve(args.before,True),'after':serve(args.after,False)}
report={'before':{},'after':{}}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--use-angle=metal'])
        report['chrome']=browser.version
        for job in roles:
            for side in ('after','before'):
                report[side][job]=run(browser,servers[side],side,job,report['after'].get(job) if side=='before' else None)
                row=report[side][job]
                print(side,job,row['ordinary'][0]['msAfterInput'],[i['f'] for i in row['wake'][0]['ink'] if i['k'].startswith('role-ink:')],flush=True)
                (args.output/'live-role-ink.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
        browser.close()
    contact(report,'normal'); contact(report,'wake')
finally:
    for server in servers.values():server.shutdown()
