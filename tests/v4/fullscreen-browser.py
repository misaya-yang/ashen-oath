"""Test native full-screen and touch controls on the production start URL."""
import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--window-size=1440,900'])
 for dims in [(1280,720),(1440,900),(844,390),(390,844)]:
  touch=dims[0]<900
  page=b.new_page(viewport=dict(zip(('width','height'),dims)),has_touch=touch,is_mobile=touch)
  page.goto(sys.argv[1])
  page.locator('#newGame').wait_for(timeout=30000)
  f=page.get_by_role('button',name='进入全屏')
  (f.tap if touch else f.click)()
  page.wait_for_function('document.fullscreenElement===document.documentElement')
  def size():
   return page.evaluate("""()=>({width:innerWidth,height:innerHeight,stage:document.querySelector('#stage').getBoundingClientRect().toJSON(),button:document.querySelector('.game-fullscreen-control button').getBoundingClientRect().toJSON()})""")
  print(dims,'title',size(),flush=True)
  page.locator('#newGame').click();page.locator('[data-class=guardian]').click();page.locator('#beginJourney').click()
  page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'&&!window.__ASHEN__.snapshot().paused")
  stage=size()['stage']
  assert stage['x']>=0 and stage['y']>=0 and stage['right']<=dims[0]+1 and stage['bottom']<=dims[1]+1,stage
  field=page.locator('.game-fullscreen-overscan')
  if dims==(1280,720):
   assert not field.is_visible()
  else:
   assert field.is_visible() and field.bounding_box()=={'x':0,'y':0,'width':dims[0],'height':dims[1]}
  assert 'bg-sanctuary-hd.webp' in field.evaluate("(e)=>getComputedStyle(e).backgroundImage")
  if touch:
   interact=page.get_by_role('button',name='交互')
   assert interact.bounding_box()['height']>=44
   assert page.locator('.interact-hint kbd').inner_text()=='交互'
   cdp=page.context.new_cdp_session(page)
   def hold(button, milliseconds):
    box=button.bounding_box()
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}]})
    page.wait_for_timeout(milliseconds)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   hold(interact,100)
   dialogue=page.get_by_role('dialog')
   dialogue.wait_for(timeout=6000)
   print(dims,'opened dialogue',flush=True)
   accept=dialogue.locator('[data-accept=q1]')
   assert accept.bounding_box()['height']>=44
   assert page.get_by_role('button',name='退出全屏').bounding_box()['height']>=44
   accept.tap()
   dialogue.get_by_role('button',name='关闭面板').tap()
   page.wait_for_function("window.__ASHEN__.snapshot().campaign.quests.q1==='active'")
   assert '点「舆图」选择' in page.locator('.location-hud').inner_text()
   # Real Chromium touch reaches the movement handler, including in landscape.
   before=page.evaluate("window.__ASHEN__.snapshot().combat.player.x")
   hold(page.get_by_role('button',name='→'),240)
   assert page.evaluate("window.__ASHEN__.snapshot().combat.player.x")>before
  print(dims,'town',size(),flush=True)
  page.get_by_role('button',name='退出全屏').click();page.wait_for_function('!document.fullscreenElement')
  if dims!=(1280,720):
   assert field.is_visible()  # Windowed gameplay also fills the surround.
  page.close()
