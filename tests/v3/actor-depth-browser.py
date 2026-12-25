"""Count Phaser's real display-list work, separately from the uninstrumented FPS run.
Only wraps timing-neutral delegates on the list instance in a disposable Chrome profile.
No game clock override, game-state edit, custom scene, or changed asset is used.
"""
import argparse,json
from pathlib import Path
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium',required=True)
parser.add_argument('--url',required=True)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args()

def game_object_id(cdp):
    # Read Phaser's instance held by the production renderer diagnostic. Use the
    # CDP debugger scope, without installing a game hook or modifying the bundle.
    f=cdp.send('Runtime.evaluate',{'expression':'window.__ASHEN__.renderer'})['result']['objectId']
    def properties(ref):
        return cdp.send('Runtime.getProperties',{'objectId':ref,'ownProperties':True})
    scopes=next(p['value']['objectId'] for p in properties(f)['internalProperties'] if p['name']=='[[Scopes]]')
    for scope in properties(scopes)['result']:
        v=scope.get('value',{})
        if 'Closure' not in v.get('description',''):continue
        for item in properties(v['objectId'])['result']:
            value=item.get('value',{})
            if value.get('type')!='object' or not value.get('objectId'):continue
            obj=value['objectId']
            is_game=cdp.send('Runtime.callFunctionOn',{'objectId':obj,'functionDeclaration':
              'function(){return !!(this.scene?.getScene && this.loop && this.renderer && this.canvas)}','returnByValue':True})
            if is_game.get('result',{}).get('value'):return obj
    raise RuntimeError('Cannot inspect the live game closure in this Chrome build')

INSTALL="""function(key){
 const scene=this.scene.getScene(key),list=scene.children,q=list.queueDepthSort,s=list.depthSort;
 const c={scene:key,frames:0,requests:0,sorts:0,objects:list.length,start:performance.now()};
 list.queueDepthSort=function(...args){c.requests++;return q.apply(this,args)};
 list.depthSort=function(...args){if(this.sortChildrenFlag)c.sorts++;return s.apply(this,args)};
 const tick=()=>c.frames++;
 this.events.on('postrender',tick);
 window.__stopDepthCount=()=>{
   this.events.off('postrender',tick);list.queueDepthSort=q;list.depthSort=s;
   return {...c,elapsedMs:performance.now()-c.start};
 };
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--no-sandbox'])
    context=b.new_context(viewport={'width':1280,'height':720})
    page=context.new_page(); errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    cdp=context.new_cdp_session(page)
    page.goto(args.url,wait_until='networkidle')
    tag=page.locator('[data-running-build]').get_attribute('data-running-build')
    page.locator('#newGame').click();page.locator('[data-class=guardian]').click();page.locator('#beginJourney').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
    page.wait_for_timeout(300)
    game=game_object_id(cdp)
    def instrument(scene):
        r=cdp.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':INSTALL,'arguments':[{'value':scene}]})
        assert 'exceptionDetails' not in r,r
    instrument('Town')
    # Sample full real frames; not dependent on an approximate sleep duration.
    page.evaluate("() => new Promise(done=>{let n=0;const tick=()=>++n===121?done():requestAnimationFrame(tick);requestAnimationFrame(tick)})")
    town=page.evaluate('window.__stopDepthCount()')
    page.keyboard.press('Tab');page.locator('#showDelves').click();page.locator('[data-mode=endless]').click();page.locator('#enterDelve').click()
    page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
    physical=preset_keys(page)
    page.wait_for_timeout(350);instrument('Dungeon')
    page.keyboard.down('KeyD');page.wait_for_timeout(920);page.keyboard.up('KeyD')
    for key in ['KeyI','KeyJ','KeyJ','KeyJ','KeyU','KeyO','KeyP',physical.awakening,'KeyJ','KeyJ','KeyJ','KeyJ','KeyJ',physical.dodge,'KeyJ','KeyU']:
        page.keyboard.press(key,delay=24);page.wait_for_timeout(255)
    page.wait_for_timeout(650)
    fight=page.evaluate('window.__stopDepthCount()')
    hits=page.evaluate("window.__ASHEN__.events().filter(e=>e.type==='hit').length")
    report={'build':tag,'town':town,'fight':fight,'hits':hits,'errors':errors}
    print(report)
    assert town['frames']>=115 and fight['frames']>200 and hits>0 and not errors
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    b.close()
