"""Exercise auxiliary shortcuts through public keyboard, mouse and touch controls."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', default='http://localhost:8080/')
parser.add_argument('--chromium', required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)

cases = [
    ('guardian', 'keyboard', 1280, 720, 'guardian_reflect', 'guardian_boomerang', 'guardian_drop'),
    ('swordsman', 'mouse', 1280, 720, 'aux_coal_hook', 'aux_heel_quake', 'aux_wandering_edges'),
    ('mage', 'touch', 844, 390, 'aux_brazier_fan', 'aux_frost_shell', 'aux_frost_sink'),
    ('elementalist', 'touch', 390, 844, 'elementalist_meteor', 'elementalist_lance', 'elementalist_blink'),
]

def run(browser, case):
    job, source, width, height, *skills = case
    touch = source == 'touch'
    context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch, is_mobile=touch)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: errors.append([response.status, response.url]) if response.status >= 400 else None)
    try:
        page.goto(args.url, wait_until='networkidle')
        build = page.locator('[data-running-build]').get_attribute('data-running-build')
        page.locator('#newGame').click()
        page.locator(f'[data-class="{job}"]').click()
        page.locator('[data-difficulty="explore"]').click()
        page.locator('#beginJourney').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Town'")
        if touch:
            page.get_by_role('button', name='舆图').click()
        else:
            page.keyboard.press('Tab')
        page.locator('#showDelves').click()
        page.locator('[data-mode="dungeon"]').click()
        page.locator('#enterDelve').click()
        page.wait_for_function("window.__ASHEN__.snapshot().scene==='Dungeon'")
        hotbar = page.locator('.touch-hotbar' if touch else '.hud > .hotbar')
        assert hotbar.locator('> [data-combat-slot]').count() == 5
        aux = hotbar.get_by_role('group', name='副栏招式').locator('[data-combat-slot]')
        assert aux.count() == 3
        page.screenshot(path=args.output / f'{source}-{job}.jpg', type='jpeg', quality=90)
        casts = []
        for index, expected in enumerate(skills):
            button = aux.nth(index)
            assert button.get_attribute('data-combat-skill') == expected
            if source == 'mouse':
                button.click()
            elif touch:
                button.tap()
            else:
                page.keyboard.press(f'Digit{index+1}')
            page.wait_for_function("""id => window.__ASHEN__.events().some(event =>
                event.actorId==='player'&&event.type==='action'&&event.phase==='start'&&event.moveId===id)""", arg=expected)
            expect(button).to_have_attribute('data-skill-state', 'cooldown')
            casts.append(expected)
            page.wait_for_function("""id => window.__ASHEN__.snapshot().combat.player.action?.id!==id""", arg=expected)
        assert page.evaluate("window.__ASHEN__.snapshot().campaign.tutorial.includes('skill')")
        assert not errors, errors
        return {'build':build,'job':job,'source':source,'width':width,'height':height,'casts':casts,'errors':errors}
    finally:
        context.close()

with sync_playwright() as browser_tools:
    browser = browser_tools.chromium.launch(executable_path=args.chromium, channel='chrome')
    try:
        receipts = [run(browser, case) for case in cases]
    finally:
        browser.close()

(args.output / 'auxiliary-arts.json').write_text(json.dumps(receipts, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(receipts, ensure_ascii=False))
