"""Replay the real Paladin J input collision against a production build."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = 'http://localhost:8080/'


def route_build(route, build):
    path = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
    base = ROOT if path.startswith('assets/') else build
    target = (base / path).resolve()
    if target.is_relative_to(base.resolve()) and target.is_file():
        route.fulfill(path=target)
    else:
        route.fulfill(status=404, body=f'Missing {path}')


p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--chromium', required=True)
p.add_argument('--build', type=Path, required=True)
p.add_argument('--output', type=Path, required=True)
p.add_argument('--baseline', action='store_true', help='Observe pre-fix behavior only.')
args = p.parse_args()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium, args=['--use-angle=metal'])
    result = {}
    for case in ('sprint_with_recent_taps', 'sprint_released_same_sample', 'released_chord_then_cooldown'):
        with browser.new_context(viewport={'width': 1280, 'height': 720}) as context:
            page = context.new_page()
            errors = []
            page.bring_to_front()
            page.clock.install()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route(ORIGIN + '**', lambda route: route_build(route, args.build))
            page.goto(ORIGIN, wait_until='networkidle')
            badge = page.locator('[data-running-build]').get_attribute('data-running-build')
            page.get_by_role('button', name='进入演武场', exact=False).click()
            page.locator('[data-practice-class="paladin"]').click()
            page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training' && !window.__ASHEN__.snapshot().paused")
            page.clock.pause_at(page.evaluate('Date.now()') + 100)

            def chord():
                page.keyboard.press('KeyD')
                page.clock.run_for(45)
                page.keyboard.press('KeyD')
                page.clock.run_for(45)

            chord()
            if case.startswith('sprint'):
                page.keyboard.down('KeyD')
            page.keyboard.press('KeyJ')
            if case == 'sprint_released_same_sample':
                page.keyboard.up('KeyD')
            page.clock.run_for(610)
            if case == 'sprint_with_recent_taps':
                page.keyboard.up('KeyD')
            if case == 'released_chord_then_cooldown':
                chord()
                page.keyboard.press('KeyJ')
                page.clock.run_for(610)

            moves = page.evaluate("""window.__ASHEN__.events().filter(e=>e.actorId==='player' &&
                e.type==='action' && e.phase==='start').map(e=>e.moveId)""")
            if not args.baseline:
                assert moves == (['sword_lunge'] if case.startswith('sprint') else ['paladin_flame','paladin_normal_1']), (case, moves, page.evaluate('window.__ASHEN__.snapshot().paused'), errors)
            assert not errors, errors
            result[case] = {'build': badge, 'moves': moves, 'errors': errors}
    browser.close()

args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, ensure_ascii=False))
