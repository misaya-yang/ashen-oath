"""Capture a native fight, replay identical painted-body checks with both algorithms in Chrome.
Build the before/after occlusion.ts as IIFEs named oldMask / newMask (see REPORT).
This modifies neither game objects nor the simulation; timings are CPU kernel timings, NOT FPS.
"""
import argparse, gzip, json, statistics, hashlib
from pathlib import Path
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright

def game_object_id(cdp):
    def props(obj):return cdp.send('Runtime.getProperties',{'objectId':obj,'ownProperties':True})
    f=cdp.send('Runtime.evaluate',{'expression':'window.__ASHEN__.renderer'})['result']['objectId']
    scopes=next(p['value']['objectId'] for p in props(f)['internalProperties'] if p['name']=='[[Scopes]]')
    for scope in props(scopes)['result']:
        v=scope.get('value',{})
        if 'Closure' not in v.get('description',''):continue
        for p in props(v['objectId'])['result']:
            v=p.get('value',{})
            if v.get('type')!='object' or not v.get('objectId'):continue
            result=cdp.send('Runtime.callFunctionOn',{'objectId':v['objectId'],'functionDeclaration':
                'function(){return !!(this.scene?.getScene&&this.loop&&this.renderer&&this.canvas)}','returnByValue':True})
            if result.get('result',{}).get('value'):return v['objectId']
    raise RuntimeError('Could not inspect Phaser game')

CAPTURE="""function(){
 const scene=this.scene.getScene('Dungeon'),pairs=[],frames=[],copy=b=>({...b});
 let n=0;
 const add=()=>{const hero=scene.actors.get('player')?.body,p=scene.sim.player;if(!hero||p.dead)return;
   const base=copy(hero),initial=pairs.length;for(const a of scene.sim.enemies){
     const foe=scene.actors.get(a.uid)?.body;
     if(!a.dead&&foe&&foe.depth>=hero.depth){const front=copy(foe);pairs.push([base,front,0]);
       if(a.boss&&oldMask.coversPlayer(base,front))pairs.push([base,front,.28]);}
   }frames.push(pairs.length-initial);n++;};
 this.events.on('postrender',add);
 window.finishMaskCapture=()=>{this.events.off('postrender',add);window.maskPairs=pairs;return {frames:n,perFrame:frames};};
 window.useMaskCorpus=rows=>{const load=r=>{const [atlas,frame,layout,originX,originY,scale,x,y,dir,tex,name]=r;
   return {atlas,frame,layout,originX,originY,scale,x,y,dir,textureFrame:scene.textures.get(tex).get(name)}};
   window.maskPairs=rows.map(([a,b,s])=>[load(a),load(b),s]);};
}"""
SERIAL="""() => {const pack=b=>[b.atlas,b.frame,b.layout,b.originX,b.originY,b.scale,b.x,b.y,b.dir,b.textureFrame.texture.key,b.textureFrame.name];
 return maskPairs.map(([a,b,s])=>[pack(a),pack(b),s]);}"""
MEASURE="""(rounds)=>{const cases=window.maskPairs,funcs=[oldMask.coversPlayer,newMask.coversPlayer],matches=[];
 let accepted=0,inAABB=0;for(let i=0;i<cases.length;i++){
   const [a,b,s]=cases[i],x=funcs[0](a,b,s),y=funcs[1](a,b,s);
   if(x!==y)matches.push(i);if(x)accepted++;
   const h=a.layout[4];if(Math.abs(b.x-a.x)<=h*a.scale*.47+Math.max(b.originX,b.layout[0]-b.originX)*b.scale
      &&b.y+(b.layout[1]-b.originY)*b.scale>=a.y-h*a.scale*1.08
      &&b.y-b.originY*b.scale<=a.y-h*a.scale*.2)inAABB++;
 }
 const run=(fn,repeats)=>{let total=0;const start=performance.now();
  for(let r=0;r<repeats;r++)for(let j=0;j<cases.length;j++){
   const c=cases[j];if(fn(c[0],c[1],c[2]))total++;}
  const ms=performance.now()-start;
  if(total!==accepted*repeats)throw new Error('Changed count during replay');
  return ms;};
 const repeats=Math.max(16,Math.ceil(70000/cases.length));
 run(funcs[0],Math.ceil(repeats/2));run(funcs[1],Math.ceil(repeats/2));
 let times=[[],[]];for(let i=0;i<rounds;i++)for(const k of i%2?[1,0]:[0,1])times[k].push(run(funcs[k],repeats));
 return {pairs:cases.length,accepted,inAABB,mismatches:matches,repeats,timesMs:times};}"""

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('chromium','before-js','after-js','output'):p.add_argument('--'+name,required=True)
    p.add_argument('--url',default='http://localhost:8080/')
    p.add_argument('--reuse-corpus',type=Path);args=p.parse_args()
    out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--no-sandbox'])
        # Isolated origin/storage; no player saves are involved.
        cx=b.new_context(viewport={'width':1280,'height':720});pg=cx.new_page();errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
        pg.goto(args.url,wait_until='networkidle')
        build=pg.locator('[data-running-build]').get_attribute('data-running-build')
        pg.locator('#newGame').click();pg.locator('[data-class=guardian]').click();pg.locator('#beginJourney').click()
        pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        pg.keyboard.press('Tab');pg.locator('#showDelves').click();pg.locator('[data-mode=endless]').click();pg.locator('#enterDelve').click()
        pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
        physical=preset_keys(pg)
        for path in (args.before_js,args.after_js):pg.add_script_tag(path=path)
        initial=pg.evaluate("window.__ASHEN__.snapshot().combat.enemies.filter(x=>!x.dead).length")
        cd=cx.new_cdp_session(pg);ref=game_object_id(cd)
        installed=cd.send('Runtime.callFunctionOn',{'objectId':ref,'functionDeclaration':CAPTURE})
        assert 'exceptionDetails' not in installed,installed
        if args.reuse_corpus:
            pg.evaluate('finishMaskCapture()')
            data=json.loads(gzip.decompress(args.reuse_corpus.read_bytes()))
            pg.evaluate('rows=>useMaskCorpus(rows)',data['pairs'])
            capture=data['capture']
        else:
            pg.keyboard.down('KeyD');pg.wait_for_timeout(1180);pg.keyboard.up('KeyD')
            for key in ['KeyI','KeyJ','KeyJ','KeyU','KeyO','KeyP',physical.awakening,'KeyJ','KeyJ','KeyJ','KeyJ','KeyJ',physical.dodge,'KeyJ','KeyU']:
                pg.keyboard.press(key,delay=23);pg.wait_for_timeout(245)
            pg.wait_for_timeout(800)
            capture=pg.evaluate('finishMaskCapture()')
            capture['hits']=pg.evaluate("window.__ASHEN__.events().filter(e=>e.type==='hit').length")
            data={'capture':capture,'pairs':pg.evaluate(SERIAL)}
        pg.keyboard.press('Escape');pg.wait_for_function('window.__ASHEN__.snapshot().paused')
        raw=json.dumps(data,separators=(',',':')).encode()
        (out/'native-pairs.json.gz').write_bytes(gzip.compress(raw,mtime=0))
        measured=pg.evaluate(MEASURE,12)
        med=[statistics.median(v) for v in measured['timesMs']]
        summary={'build':build,'chrome':b.version,'renderer':pg.evaluate('window.__ASHEN__.renderer()'),
          'errors':errors,'initialEnemies':initial,'capturedFrames':capture['frames'],'hits':capture['hits'],
          'pairSHA256':hashlib.sha256(raw).hexdigest(),'origin':args.url,**measured,
          'medianMs':med,'medianReductionPct':100*(1-med[1]/med[0])}
        print(json.dumps({k:v for k,v in summary.items() if k!='timesMs'},ensure_ascii=False),flush=True)
        (out/'measurements.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
        assert initial==8 and capture['hits']>0 and measured['accepted']>10 and not errors and not measured['mismatches'],summary
        b.close()
if __name__=='__main__':main()
