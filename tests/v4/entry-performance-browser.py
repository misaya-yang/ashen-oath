"""Measure cold entry on a shaped connection. Writes no media or browser profile."""
import argparse
import json
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright


def retry_before_boot(browser, url, asset):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    try:
        page = context.new_page()
        page.set_default_timeout(15000)
        target = '**/app/' + asset
        page.route(target, lambda route: route.abort('failed'))
        page.goto(url, wait_until='domcontentloaded')
        button = page.get_by_role('link', name='重新读取')
        button.wait_for()
        assert button.bounding_box()['height'] >= 44
        page.unroute(target)
        button.tap()
        page.locator('#quickVault').wait_for()
        assert page.evaluate("!localStorage.getItem('ashen_oath_v2') && !localStorage.getItem('ashen_oath_v2_vault')")
        print('recovered', asset, flush=True)
    finally:
        context.close()


def measure(browser, url, job, journey, phone, throttle):
    view = {'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 720}
    context = browser.new_context(viewport=view, has_touch=phone, is_mobile=phone)
    try:
        page = context.new_page()
        page.set_default_timeout(90000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.on('response', lambda response: errors.append(response.status) if response.status >= 400 else None)
        if throttle:
            network = context.new_cdp_session(page)
            network.send('Network.enable')
            network.send('Network.emulateNetworkConditions', {
                'offline': False, 'latency': 110, 'downloadThroughput': 1_500_000,
                'uploadThroughput': 500_000, 'connectionType': 'cellular4g',
            })
        start = monotonic()
        page.goto(url, wait_until='commit')
        opener = page.locator('#startPrologue' if journey else '#quickVault')
        opener.wait_for()
        title = monotonic() - start
        opener.click()
        page.locator(f'[data-class="{job}"]').click()
        page.wait_for_timeout(600)
        # Observe the real progressbar, including a jump caused by a warm sheet.
        page.evaluate("""() => {
          window.percentages = [];
          const observer = new MutationObserver(() => {
            const n = document.querySelector('[data-scene-transfer] [role=progressbar]');
            if (n) window.percentages.push(Number(n.getAttribute('aria-valuenow')));
          });
          observer.observe(document.body, {subtree:true, childList:true,
            attributes:true, attributeFilter:['aria-valuenow']});
        }""")
        start = monotonic()
        page.locator('#beginPrologue' if journey else '#beginVault').click()
        page.wait_for_function("""() => !!window.__ASHEN__.snapshot().combat ||
          !!document.querySelector('[role=alert]')""")
        seconds = monotonic() - start
        result = page.evaluate("""() => {
          const s = window.__ASHEN__.snapshot();
          const all = performance.getEntriesByType('resource');
          const images = all.filter(p=>p.initiatorType==='xmlhttprequest' && !p.name.endsWith('.json'));
          return {scene:s.scene, room:s.campaign?.run?.room, ready:!!s.combat && !s.paused,
            error:document.querySelector('[role=alert]')?.innerText,
            build:document.querySelector('script[type=module]').getAttribute('src'),
            transferBytes:all.reduce((n,p)=>n+p.transferSize,0),
            requests:images.length, progress:window.percentages};
        }""")
        assert not errors and result['ready'] and not result.get('error'), (errors, result)
        assert result['scene'] == 'Dungeon' and result['room'] == ('ambush' if journey else 'vault-1'), result
        readings = result.pop('progress')
        assert readings == sorted(readings) and all(0 <= n <= 100 for n in readings), readings
        if throttle:
            assert any(0 < n < 99 for n in readings), readings
        page.locator('.hud').wait_for()
        assert page.locator('[data-scene-transfer]').count() == 0
        print(json.dumps(dict(result, job=job, viewport=view, titleSeconds=round(title, 2),
                              entrySeconds=round(seconds, 2), progressSteps=len(set(readings)))), flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', required=True, type=Path, help='Playwright chrome-headless-shell')
    parser.add_argument('--url', default='http://localhost:8080/')
    parser.add_argument('--unthrottled', action='store_true')
    parser.add_argument('--check-retry', action='store_true', help='Interrupt each production entry bundle before boot')
    args = parser.parse_args()
    if args.chromium.resolve().stem != 'chrome-headless-shell':
        parser.error('Pass the dedicated Playwright chrome-headless-shell executable.')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, headless=True)
        try:
            if args.check_retry:
                for asset in ['game-*.js', 'load-*.js', 'game-*.css']:
                    retry_before_boot(browser, args.url, asset)
            for case in [('swordsman', False, False), ('guardian', False, True),
                         ('swordsman', True, False), ('elementalist', False, False)]:
                measure(browser, args.url, *case, not args.unthrottled)
        finally:
            browser.close()
