"""Compare actual Chrome canvas crops for ordinary walking. Controlled clock for pose parity only, never for FPS."""
from pathlib import Path
import argparse,hashlib
import json,io
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
for flag in ('chromium','before','after'):parser.add_argument('--'+flag,required=True)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args(); out=args.output;out.mkdir(exist_ok=True,parents=True)
summary={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--no-sandbox'])
 for arm in ['before','after']:
  cx=browser.new_context(viewport={'width':1280,'height':720});p=cx.new_page()
  p.clock.install();p.goto(getattr(args,arm),wait_until='networkidle')
  p.locator('#newGame').click();p.locator('[data-class=guardian]').click();p.locator('#beginJourney').click()
  p.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
  p.clock.pause_at(p.evaluate('Date.now()')+100)
  p.keyboard.press('Escape');p.clock.run_for(180);p.keyboard.press('Escape');p.clock.run_for(64)
  p.keyboard.down('KeyD')
  rows=[]
  for idx,ms in enumerate([64,64,64,64,64]):
   p.clock.run_for(ms)
   a=p.evaluate("""()=>{const s=window.__ASHEN__.art().find(a=>a.uid==='player'),c=window.__ASHEN__.snapshot().combat.player;return {x:c.x,y:c.y,z:c.z,pose:c.pose,frame:s.sprite.frame,texture:s.sprite.texture,sx:s.sprite.x,sy:s.sprite.y}}""")
   rows.append(a)
   # Game canvas has a 1280x720 projection; the camera is at the start of town.
   buf=p.locator('#phaser-game canvas').screenshot(type='png')
   im=Image.open(io.BytesIO(buf));p1=(max(0,round(a['sx']-90)),max(0,round(a['sy']-148)))
   im.crop((p1[0],p1[1],p1[0]+180,p1[1]+166)).save(out/f'{arm}-{idx}.png')
  p.keyboard.up('KeyD');cx.close();summary[arm]=rows
 browser.close()
for arm in ['before','after']:
 for i,s in enumerate(summary[arm]):
  s['rgbSHA256']=hashlib.sha256(Image.open(out/f'{arm}-{i}.png').convert('RGB').tobytes()).hexdigest()
print('exact cropped pixel matches:',sum(a['rgbSHA256']==b['rgbSHA256'] for a,b in zip(summary['before'],summary['after'])), '/ 5')
(out/'poses.json').write_text(json.dumps(summary,indent=2)+'\n')
montage=Image.new('RGB',(180*5,196*2),(20,23,31));pen=ImageDraw.Draw(montage)
for r,arm in enumerate(['before','after']):
 for i,ms in enumerate([64,128,192,256,320]):
  img=Image.open(out/f'{arm}-{i}.png');montage.paste(img,(i*180,r*196+29));pen.text((i*180+6,r*196+8),f'{arm}  +{ms} ms',fill='#eee9d6')
montage.save(out/'walk-frames.webp',quality=89)
