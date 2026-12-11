"""Verify the two tactical briefs at the real map, without changing gameplay state."""
import argparse,json
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright,expect

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--url',required=True);p.add_argument('--out',type=Path,required=True)
p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
assert urlparse(a.url).hostname in ('127.0.0.1','localhost')
root=Path(__file__).resolve().parents[2]
cases=[
    ('mi7-mage-post-q3','tidalwell','盐闸夹道','干道'),
    ('ctq-swordsman-post-q4','bonepass','埋旗雪沟','霜祭者'),
]
data={}
with sync_playwright() as w, w.chromium.launch(executable_path=a.chrome,args=['--use-angle=metal']) as b:
    for source,dungeon,room,phrase in cases:
        fixture=(root/'tests/v2/fixtures'/f'{source}.raw.json').read_text()
        with b.new_context(viewport={'width':1280,'height':720}) as ctx:
            ctx.add_init_script(f"localStorage.setItem('ashen_oath_v2',{json.dumps(fixture)});")
            pg=ctx.new_page(); errors=[]
            pg.on('pageerror',lambda e:errors.append(str(e)))
            pg.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
            pg.goto(a.url,wait_until='networkidle')
            build=pg.locator('[data-running-build]').get_attribute('data-running-build')
            pg.locator('#continueGame').click()
            pg.wait_for_function("window.__ASHEN__?.snapshot().scene==='Town'")
            pg.keyboard.press('Tab')
            pg.get_by_role('region',name='世界地图').wait_for()
            pg.locator(f'[data-dungeon={dungeon}]').click()
            hint=pg.locator(f'[data-field-intel={dungeon}]')
            expect(hint).to_contain_text(room);expect(hint).to_contain_text(phrase)
            expect(pg.locator('#enterDungeon')).to_be_enabled()
            hint.scroll_into_view_if_needed();expect(hint).to_be_in_viewport()
            pg.screenshot(path=a.out/f'{dungeon}.jpg',type='jpeg',quality=82)
            data[dungeon]={'source':source,'brief':hint.inner_text(),'build':build,'errors':errors}
            pg.locator('[data-dungeon=rootcourt]').click()
            expect(pg.locator('[data-field-intel]')).to_have_count(0)
            assert not errors,errors
(a.out/'map.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print({k:v['brief'] for k,v in data.items()})
