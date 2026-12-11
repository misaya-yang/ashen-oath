"""Production-path smoke: every title-selectable job rehearses its equipped arts.
All actions use real menu and keyboard controls. The controlled clock aligns
combat events; its output is not a frame-rate measurement.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = 'http://localhost:8080/'
JOBS = {
    'swordsman': ('ground_1', 'oath_wake'),
    'mage': ('mage_spark', 'falling_sun'),
    'paladin': ('paladin_normal_1', 'paladin_awakening'),
    'assassin': ('assassin_normal_1', 'assassin_awakening'),
    'guardian': ('guardian_normal_1', 'guardian_awakening'),
    'priest': ('priest_normal_1', 'priest_awakening'),
    'elementalist': ('elementalist_normal_1', 'elementalist_awakening'),
}
EVENTS = """() => window.__ASHEN__.events().filter(e=>e.actorId==='player')"""


def serve(route, build):
    path = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
    base = (ROOT if path.startswith('assets/') else build).resolve()
    dest = (base / path).resolve()
    if dest.is_file() and dest.is_relative_to(base):
        route.fulfill(path=dest)
    else:
        route.fulfill(status=404, body='missing ' + path)


def rehearse(browser, build, job):
    normal, awakening = JOBS[job]
    with browser.new_context(viewport={'width': 1280, 'height': 720}, service_workers='block') as context:
        page = context.new_page()
        page.bring_to_front()
        page.clock.install()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
        page.route(ORIGIN + '**', lambda route: serve(route, build))
        page.goto(ORIGIN, wait_until='networkidle')
        stamp = page.locator('[data-running-build]').get_attribute('data-running-build')
        page.get_by_role('button', name='进入演武场', exact=False).click()
        page.locator(f'[data-practice-class="{job}"]').click()
        page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training' && !window.__ASHEN__.snapshot().paused")
        page.clock.pause_at(page.evaluate('Date.now()') + 150)
        page.clock.run_for(200)
        slots = [page.locator(f'[data-combat-slot="{i}"]:visible').get_attribute('data-combat-skill') for i in range(5)]
        assert all(slots) and len(set(slots)) == 5 and slots[4] == awakening, (job, slots)

        def cast(key, move, wait):
            earlier = page.evaluate("Math.max(0,...window.__ASHEN__.events().map(e=>e.id))")
            page.keyboard.press(key)
            page.clock.run_for(wait)
            event = [e for e in page.evaluate(EVENTS) if e['id'] > earlier]
            assert any(e.get('phase') == 'start' and e.get('moveId') == move for e in event), (job,key,move,event[-8:])
            assert any(e.get('phase') == ('formation' if key == 'Space' else 'strike') and e.get('moveId') == move for e in event), (job,key,move,event[-8:])
            return event

        cast('KeyJ', normal, 900)
        for key, move in zip(('KeyU','KeyI','KeyO','KeyP'), slots):
            cast(key, move, 1600)
        page.clock.run_for(3500)
        events = cast('Space', awakening, 2250)
        beats = [e.get('phase') for e in events if e.get('kind') == 'awakening' and e.get('moveId') == awakening]
        assert beats == ['formation','volley','volley','volley','volley','finisher','dissolve'], (job,beats)
        assert not errors, (job, errors)
        return {'build':stamp,'normal':normal,'slots':slots,'awakeningPhases':beats,'errors':errors}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--chromium', required=True)
    p.add_argument('--build', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--job', action='append', choices=JOBS)
    a = p.parse_args()
    a.output.parent.mkdir(parents=True, exist_ok=True)
    results = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=a.chromium, args=['--use-angle=metal'])
        for job in a.job or JOBS:
            results[job] = rehearse(browser, a.build, job)
            a.output.write_text(json.dumps(results, indent=2) + '\n')
            print(job, '/'.join(results[job]['slots']), flush=True)
        browser.close()


if __name__ == '__main__':
    main()
