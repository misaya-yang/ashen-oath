"""Exercise HTTP failure, bad bitmap bytes and a stalled boot on the production start URL."""
import sys,os
from playwright.sync_api import sync_playwright
kind=sys.argv[2]; base=sys.argv[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 e=[]; page.on('pageerror',lambda err:e.append(str(err)))
 url='**/assets/manifest-v2.json' if kind!='decode' else '**/assets/bg-sanctuary-hd.webp'
 if kind=='timeout':
  page.clock.install()
  page.route(url,lambda route:None)
 else:
  page.route(url,lambda route:route.fulfill(status=404 if kind=='404' else 200,content_type='image/webp',body='broken'))
 page.goto(base,wait_until='domcontentloaded')
 if kind=='timeout':
  page.locator('.loading-screen').wait_for()
  page.clock.fast_forward(20500)
 alert=page.get_by_role('alert')
 alert.wait_for(timeout=5000)
 reload=alert.get_by_role('button',name='重新读取')
 assert reload.bounding_box()['height']>=44 and page.locator('#stage').get_attribute('inert') is not None
 assert page.get_by_role('button',name='进入全屏').count()==0
 assert not e,e
 page.unroute(url);reload.tap()
 page.locator('#newGame').wait_for(timeout=30000)
 assert not e,e
 print(kind,'PASS',flush=True)
