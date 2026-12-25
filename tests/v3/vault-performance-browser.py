"""Measure real rAF intervals during native input in the opening endless encounter."""
import argparse,json,statistics
from pathlib import Path
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium', required=True)
parser.add_argument('--url', default='http://localhost:8080/')
parser.add_argument('--output', required=True, type=Path)
args=parser.parse_args()
D=args.output
D.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--no-sandbox'])
 page=b.new_page(viewport={'width':1280,'height':720}); errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
 page.on('console',lambda s:errors.append(s.text[:140]) if s.type in ['error','warning'] else None)
 page.goto(args.url,wait_until='networkidle')
 entry=page.locator('[data-running-build]').get_attribute('data-running-build')
 page.locator('#newGame').click()
 page.locator('[data-class=guardian]').click()
 page.locator('#beginJourney').click()
 page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
 page.keyboard.press('Tab')
 page.locator('#showDelves').click()
 page.locator('[data-mode=endless]').click()
 page.locator('#enterDelve').click()
 page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
 page.wait_for_timeout(350)
 initial=page.evaluate("window.__ASHEN__.snapshot().combat.enemies.filter(e=>!e.dead).length")
 assert initial>=5
 physical=preset_keys(page)
 data=page.evaluate_handle("""() => {let last=0;const stats={active:true,samples:[]};
 function tick(t){if(last)stats.samples.push(t-last);last=t;if(stats.active)requestAnimationFrame(tick)}
 requestAnimationFrame(tick);return stats}""")
 page.keyboard.down('KeyD');page.wait_for_timeout(920);page.keyboard.up('KeyD')
 for key in ['KeyI','KeyJ','KeyJ','KeyJ','KeyU','KeyO','KeyP',physical.awakening,'KeyJ','KeyJ','KeyJ','KeyJ','KeyJ',physical.dodge,'KeyJ','KeyU']:
  page.keyboard.press(key,delay=24);page.wait_for_timeout(255)
 page.wait_for_timeout(650)
 frames=data.evaluate("s=>{s.active=false;return s.samples}")
 sorted_frames=sorted(frames)
 def q(n):return round(sorted_frames[round((len(frames)-1)*n)],2)
 stats=page.evaluate("""() => ({renderer:window.__ASHEN__.renderer(),performance:window.__ASHEN__.performance(),
   damageEvents:window.__ASHEN__.events().filter(e=>e.type==='hit').length,
   cast:window.__ASHEN__.events().filter(e=>e.phase==='start'&&e.actorId==='player').map(e=>e.moveId),
   remaining:window.__ASHEN__.snapshot().combat.enemies.filter(e=>!e.dead).length})""")
 report={'build':entry,'environment':b.version,'startEnemies':initial,'samples':len(frames),'fps':round(1000/statistics.mean(frames),2),'p95':q(.95),'p99':q(.99),'max':q(1),'over20':sum(v>20 for v in frames),**stats,'errors':errors}
 (D/'endless-perf.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(report)
 assert stats['damageEvents']>0 and not errors
 b.close()
