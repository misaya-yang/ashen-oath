"""Native guard walks into endless enemies; fixed clock synchronizes pictures only, NOT a timing test."""
import argparse, hashlib, io, json
from pathlib import Path
from PIL import Image,ImageDraw,ImageChops
from playwright.sync_api import sync_playwright
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('crowd',Path(__file__).with_name('occlusion-crowd-browser.py'))
crowd=module_from_spec(spec);spec.loader.exec_module(crowd)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('before','after','chromium','output'):p.add_argument('--'+name,required=True)
    a=p.parse_args();out=Path(a.output);out.mkdir(exist_ok=True,parents=True)
    info={};shots={}
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=a.chromium,args=['--use-angle=metal','--no-sandbox'])
        for tag in ('before','after'):
            cx=b.new_context(viewport={'width':1280,'height':720});pg=cx.new_page()
            pg.clock.install(time="2026-12-10T14:00:00Z")
            pg.goto(getattr(a,tag),wait_until='networkidle')
            pg.locator('#newGame').click();pg.locator('[data-class=guardian]').click();pg.locator('#beginJourney').click()
            pg.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
            pg.keyboard.press('Tab');pg.locator('#showDelves').click();pg.locator('[data-mode=endless]').click()
            pg.locator('#enterDelve').focus();pg.clock.pause_at(pg.evaluate('new Date(Date.now()+192).toISOString()'))
            pg.keyboard.press('Enter')
            for _ in range(250):
                pg.clock.run_for(16)
                if pg.evaluate("window.__ASHEN__.snapshot()?.scene==='Dungeon'"):break
            else:raise AssertionError('Real entry did not transition')
            pg.keyboard.down('KeyD')
            cd=cx.new_cdp_session(pg)
            game=crowd.game_object_id(cd)
            # Only read paths used by the live actor drawing. No teleports or spawns.
            cd.send('Runtime.callFunctionOn',{'objectId':game,'functionDeclaration':"""function(){
              const scene=this.scene.getScene('Dungeon');
              window.maskView=()=>{const h=scene.actors.get('player'),c=scene.cameras.main;
                const active=[...scene.actors.values()].filter(a=>a!==h&&a.obscuresHero).length;
                return {real:scene.sim.time,px:scene.sim.player.x,py:scene.sim.player.y,cover:active,
                  screenX:h?.body.x-c.scrollX,screenY:h?.body.y-c.scrollY,remaining:scene.sim.enemies.filter(e=>!e.dead).length};
              };}"""})
            pics=[];rows=[]
            for k in range(1,45):
                if k==16:pg.keyboard.up('KeyD')
                if k in (17,27):pg.keyboard.press('KeyI' if k==17 else 'KeyJ')
                pg.clock.run_for(80)
                if k not in [13,18,23,28,33,38,43]:continue
                state=pg.evaluate('maskView()')
                shot=Image.open(io.BytesIO(pg.locator('#phaser-game canvas').screenshot(type='png'))).convert('RGB')
                x=max(0,min(1024,round(state['screenX']-128)));y=max(0,min(540,round(state['screenY']-158)))
                pic=shot.crop((x,y,x+256,y+180))
                state.update(step=k,ms=k*80,rgbSHA256=hashlib.sha256(pic.tobytes()).hexdigest())
                pics.append(pic);rows.append(state)
            pg.keyboard.up('KeyD');shots[tag]=pics;info[tag]=rows;cx.close()
        b.close()
    gates=[]
    for i,(x,y) in enumerate(zip(shots['before'],shots['after'])):
        diff=ImageChops.difference(x,y);gates.append({'step':info['before'][i]['step'],'exact':diff.getbbox() is None,
                    'changedPixels':sum(1 for c in diff.getdata() if c!=(0,0,0))})
    info['cropComparison']=gates
    (out/'pose-parity.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
    montage=Image.new('RGB',(256*len(gates),208*2),(22,25,34));draw=ImageDraw.Draw(montage)
    for j,tag in enumerate(('before','after')):
        for i,img in enumerate(shots[tag]):
            state=info[tag][i]
            draw.text((256*i+5,j*208+7),f"{tag} | {state['ms']} ms | cover: {state['cover']}",fill=(225,226,236))
            montage.paste(img,(i*256,j*208+26))
    montage.save(out/'overlap-frames.webp',lossless=True)
    print(json.dumps(gates),[x['cover'] for x in info['before']],flush=True)
if __name__=='__main__':main()
