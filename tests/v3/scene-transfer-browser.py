"""Start real campaigns in a production Chrome; verify a failed load never erases the old save."""
import argparse
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright

TARGET = "**/assets/vault/actions/guardian.webp"
SAVE = "()=>localStorage.getItem('ashen_oath_v2')"
LIVE_TOWN = """()=>window.__ASHEN__?.snapshot().scene==='Town'
 && !window.__ASHEN__.snapshot().paused
 && document.querySelector('.hud') && !document.querySelector('[data-scene-transfer]')"""


async def pick(page, job, native):
    for selector in ('#newGame', f'[data-class={job}]'):
        button = page.locator(selector)
        await (button.tap() if native else button.click())


async def failure_run(browser, url, native, mode, output):
    ctx = await browser.new_context(
        viewport={'width':390 if native else 1280,'height':844 if native else 720},
        has_touch=native, is_mobile=native, device_scale_factor=1, service_workers='block')
    page = await ctx.new_page()
    if mode=='timeout':
        await page.clock.install()
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    await page.goto(url, wait_until='domcontentloaded')
    await page.locator('#newGame').wait_for(timeout=60000)
    await pick(page,'mage',native)
    btn=page.locator('#beginJourney')
    await (btn.tap() if native else btn.click())
    await page.wait_for_function(LIVE_TOWN,timeout=35000)
    old=await page.evaluate(SAVE)
    assert old and json.loads(old)['classId']=='mage',old
    await page.reload(wait_until='domcontentloaded')
    await page.locator('#newGame').wait_for(timeout=60000)
    entered, proceed = asyncio.Event(), asyncio.Event()
    blocked_count=0

    async def intercept(route):
        nonlocal blocked_count
        blocked_count+=1
        entered.set()
        await proceed.wait()
        if mode=='http':
            await route.fulfill(status=404,body='No image')
        elif mode=='image':
            await route.fulfill(status=200,content_type='image/webp',body='this is not image data')
        else:
            await route.continue_()

    try:
        await page.route(TARGET,intercept)
        await pick(page,'guardian',native)
        btn=page.locator('#beginJourney')
        await (btn.tap() if native else btn.click())
        await asyncio.wait_for(entered.wait(), 10)
        transfer=page.locator('[data-scene-transfer]'); status=transfer.get_by_role('status')
        assert await status.inner_text()=='正在进入守火庭'
        assert await transfer.get_by_role('progressbar').is_visible()
        assert not await page.get_by_role('button',name='进入全屏').count()
        if not native:
            await page.wait_for_function("document.activeElement?.hasAttribute('data-scene-transfer')")
            await page.keyboard.press('Tab')
            assert await transfer.get_by_role('button',name='返回标题').evaluate('el=>el===document.activeElement')
            await page.keyboard.press('Shift+Tab')
            assert await transfer.get_by_role('button',name='返回标题').evaluate('el=>el===document.activeElement')
        assert await page.evaluate(SAVE)==old
        assert await page.locator('#stage').evaluate("e=>e.inert")
        pause=await page.evaluate("window.__ASHEN__.snapshot().paused")
        assert pause
        await page.wait_for_timeout(850) # Keep destination blocked long enough to prove the intermediate state.
        await page.screenshot(path=str(output/(mode+'-waiting.jpg')),type='jpeg',quality=74)
        if mode in ('http','image','timeout'):
            if mode=='timeout':
                await page.clock.fast_forward(20_500)
            else:
                proceed.set()
            alert=transfer.get_by_role('alert')
            await alert.wait_for(timeout=12000)
            assert ('加载超时' if mode=='timeout' else '无法读取场景资源') in await alert.inner_text()
            assert '返回标题' in await alert.inner_text()
            assert await page.evaluate(SAVE)==old
            await page.screenshot(path=str(output/(mode+'-failed.jpg')),type='jpeg',quality=74)
        if mode=='continue':
            proceed.set()
            await page.wait_for_function(LIVE_TOWN,timeout=35000)
            new=await page.evaluate(SAVE)
            assert new!=old and json.loads(new)['profession']=='guardian',new
        else:
            btn=transfer.get_by_role('button',name='返回标题')
            try:
                await (btn.tap() if native else btn.click())
                await page.locator('#newGame').wait_for(timeout=60000)
            finally:
                proceed.set()
            assert await page.locator('#continueGame').is_enabled()
            assert await page.evaluate(SAVE)==old
            btn=page.locator('#continueGame')
            await (btn.tap() if native else btn.click())
            await page.wait_for_function(LIVE_TOWN,timeout=35000)
            assert (await page.evaluate("window.__ASHEN__.snapshot().campaign.classId"))=='mage'
        assert not errors,errors
        return {'mode':mode,'touch':native,'targetLoads':blocked_count,'noPageErrors':not errors}
    finally:
        proceed.set()
        await ctx.close()


async def disabled_webgl(pw,args):
    browser=await pw.chromium.launch(executable_path=args.chromium,args=['--disable-webgl'])
    page=await browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    await page.goto(args.url,wait_until='domcontentloaded')
    alert=page.get_by_role('alert')
    await alert.wait_for(timeout=60000)
    assert 'WebGL' in await alert.inner_text()
    retry=alert.get_by_role('button',name='重新读取')
    assert (await retry.bounding_box())['height']>=44
    await retry.tap()
    await alert.wait_for(timeout=60000)
    assert not errors,errors
    await browser.close()
    return {'mode':'disabled-webgl','touch':True,'noPageErrors':not errors}


async def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--chromium',required=True)
    cli.add_argument('--url',default='http://localhost:8080/')
    cli.add_argument('--output',required=True,type=Path)
    args=cli.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=args.chromium,args=['--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist'])
        report=[]
        for native,mode in ((False,'continue'),(True,'http'),(False,'image'),(True,'cancel'),(False,'timeout')):
            item=await failure_run(browser,args.url,native,mode,args.output)
            print(item,flush=True)
            report.append(item)
        await browser.close()
        report.append(await disabled_webgl(pw,args))
    (args.output/'receipt.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))


if __name__=='__main__':
    asyncio.run(main())
