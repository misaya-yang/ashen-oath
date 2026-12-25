"""Measure window/foreground pixels after starting a Mage on the production URL."""
import os,sys,io,json
from pathlib import Path
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
root=Path(sys.argv[2]);root.mkdir(exist_ok=True,parents=True)
sizes=[(1182,1256),(1440,900),(1600,700),(844,390),(390,844)]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'])
 for w,h in sizes:
  touch=w<900
  page=b.new_page(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch)
  page.goto(sys.argv[1]);page.locator('#newGame').click(timeout=30000)
  page.locator('[data-class=mage]').click();page.locator('#beginJourney').click()
  page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!window.__ASHEN__.snapshot().paused")
  for fullscreen in [False,True]:
   if fullscreen:
    page.get_by_role('button',name='进入全屏').click()
    page.wait_for_function('document.fullscreenElement===document.documentElement')
   data=page.screenshot(path=root / f'{w}x{h}-{fullscreen}.png',timeout=30000)
   img=Image.open(io.BytesIO(data)).convert('RGB')
   bounds=page.locator('#stage').bounding_box(); box=page.locator('#phaser-game canvas').bounding_box()
   crops={
    'left':(0,65,int(max(14,bounds['x']-5)),h-65),
    'top':(0,65,w,max(74,int(bounds['y']-5))),
    'inside-left':(int(box['x'])+2,int(box['y'])+100,int(box['x'])+12,min(h,int(box['y']+box['height']-50))),
   }
   readings={k:[round(ImageStat.Stat(img.crop(c).convert('L')).mean[0],2),round(ImageStat.Stat(img.crop(c).convert('L')).stddev[0],2)] for k,c in crops.items() if c[1]<c[3]}
   if bounds['x']>=60:
    assert readings['left'][0]>24 and readings['left'][1]>4,readings
   if bounds['y']>=90:
    assert readings['top'][0]>24 and readings['top'][1]>4,readings
   assert readings['inside-left'][0]>20 and readings['inside-left'][1]>10,readings
   print(json.dumps({'viewport':[w,h],'fullscreen':fullscreen,'stage':bounds,'canvas':box,'samples':readings}),flush=True)
  page.close()
