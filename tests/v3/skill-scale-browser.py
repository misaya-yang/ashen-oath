"""Accept the seven opening arts per job in fresh, real Vault runs using keyboard input."""
import argparse
from dataclasses import dataclass, replace
import json
from math import ceil, hypot, isclose
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright


ORIGIN = 'http://localhost:8080/'
KEYS = 'JUIOP123'
SLOT_KEYS = 'UIOPG123'
SCREENSHOT_TIMES = (150, 250, 383, 517, 717, 950)


@dataclass(frozen=True)
class Receipt:
    type: str
    phase: str
    kind: str | None
    count: int = 1


def projectile(kind, count=1, phase='release'):
    return Receipt('projectile', phase, kind, count)


def zone(kind, count=1, phase='pulse'):
    return Receipt('zone', phase, kind, count)


@dataclass(frozen=True)
class Cast:
    move: str
    strike: str
    cost: int = 0
    cooldown: float = 0
    receipts: tuple[Receipt, ...] = ()
    role: str = 'damage'
    statuses: tuple[str, ...] = ()
    travel: int = 0
    element: str | None = None
    life_cost: bool = False
    launches: bool = False


# The opening-bar contract is independent of the build's labels and data.
# Slot G is displayed separately for jobs that begin with a learned awakening.
OPENING = {
    'elementalist': ('elementalist_awakening', 'mana', (
        Cast('elementalist_normal_1', 'orb', receipts=(projectile('orb'),), role='normal'),
        Cast('elementalist_orb', 'orb', 10, 4, (projectile('orb'), zone('burst'))),
        Cast('elementalist_spike', 'profession-fronts', 10, 6, (zone('pillar', 3),)),
        Cast('elementalist_thunder', 'chain', 10, 6, (projectile('chain', phase='arc'), zone('burst'))),
        Cast('elementalist_well', 'profession-collapse', 10, 7, (zone('vortex'), zone('burst'))),
        Cast('elementalist_meteor', 'meteor', 10, 8, (zone('meteor', 2),)),
        Cast('elementalist_lance', 'bolt', 10, 6, (projectile('bolt'),), element='frost'),
        Cast('elementalist_blink', 'blink', 10, 5, (Receipt('action', 'blink', None),),
             role='movement', travel=130),
    )),
    'swordsman': (None, 'stamina', (
        Cast('ground_1', 'cut', role='normal'),
        Cast('cinder_slash', 'slash', 14, 3.8, (zone('slash-wake', phase='burst'),)),
        Cast('sky_break', 'launch', 16, 4.5, launches=True),
        Cast('ashen_step', 'dash', 18, 5.5, (Receipt('action', 'volley', 'dash', 3),),
             role='movement', travel=125),
        Cast('reed_wave', 'wave', 13, 3.7, (projectile('wave'),)),
        Cast('aux_coal_hook', 'projectile', 12, 4.5, (projectile('hook'), zone('tether', phase='mark'))),
        Cast('aux_heel_quake', 'burst', 18, 6, (zone('rupture'),)),
        Cast('aux_wandering_edges', 'slash', 14, 5.5, role='close-range'),
    )),
    'mage': (None, 'mana', (
        Cast('mage_spark', 'bolt', receipts=(projectile('bolt'),), role='normal'),
        Cast('cinder_bolt', 'bolt', 10, 3, (projectile('bolt'),), element='fire'),
        Cast('rime_bolt', 'bolt', 11, 3.3, (projectile('bolt'),), element='frost'),
        Cast('spark_chain', 'chain', 12, 4.5, (projectile('chain', phase='arc'), zone('chain'))),
        Cast('rime_step', 'blink', 14, 6,
             (Receipt('action', 'blink', 'frost-step'), zone('frost-step-wake', phase='burst')),
             role='movement', travel=130),
        Cast('aux_brazier_fan', 'fan', 13, 4.5, (projectile('fan', 5),)),
        Cast('aux_frost_shell', 'ward', 14, 7, (zone('ward', phase='mark'),),
             role='support', statuses=('ward', 'wardTime')),
        Cast('aux_frost_sink', 'vortex', 16, 6.5, (zone('vortex', 2),)),
    )),
    'priest': ('priest_awakening', 'stamina', (
        Cast('priest_normal_1', 'wheel', role='normal'),
        Cast('priest_quake', 'profession-quake', 11, 5, (zone('rupture', 2), zone('rupture', phase='burst'))),
        Cast('priest_hook', 'projectile', 11, 5, (projectile('hook'), zone('tether', phase='mark'))),
        Cast('priest_shoulder', 'dash', 11, 5, (Receipt('action', 'volley', 'dash', 3), zone('rupture')),
             role='movement', travel=90),
        Cast('priest_banner', 'profession-stance', 11, 8, (zone('ring'), zone('ward')),
             role='damage-and-support', statuses=('ward',)),
        Cast('priest_meteor', 'meteor', 11, 7, (zone('meteor'),)),
        Cast('priest_rage', 'profession-fury', 11, 8, (zone('rage', phase='burst'),),
             role='support', statuses=('professionFury',), life_cost=True),
        Cast('priest_spin', 'spin', 11, 7, (zone('spin', 4),)),
    )),
    'guardian': ('guardian_awakening', 'stamina', (
        Cast('guardian_normal_1', 'shield-drive', role='normal'),
        Cast('guardian_crush', 'launch', 11, 4, (zone('shield-pressure', phase='mark'),), launches=True),
        Cast('guardian_wall', 'ward', 11, 7, (zone('ward', phase='mark'), zone('ward-receipt', phase='mark')),
             role='reactive', statuses=('ward', 'wardTime')),
        Cast('guardian_ram', 'dash', 11, 5, (Receipt('action', 'volley', 'dash', 3), zone('rupture')),
             role='movement', travel=90),
        Cast('guardian_fault', 'profession-fronts', 11, 6, (zone('rupture', 3),)),
        Cast('guardian_reflect', 'counter', 11, 6, role='counter', statuses=('guard', 'counter')),
        Cast('guardian_boomerang', 'profession-shield', 11, 7, (projectile('shield'), projectile('shield', phase='return')),
             statuses=('shieldAway',)),
        Cast('guardian_drop', 'meteor', 11, 8, (zone('meteor'),)),
    )),
    'assassin': ('assassin_awakening', 'stamina', (
        Cast('assassin_normal_1', 'cut', role='normal'),
        Cast('assassin_rise', 'launch', 11, 4, (zone('shadow-pinline'),), launches=True),
        Cast('assassin_backstab', 'profession-shadow', 11, 6, (Receipt('action', 'blink', None), zone('burst')),
             role='movement', statuses=('stealth',), travel=45),
        Cast('assassin_lotus', 'profession-collapse', 11, 6, (zone('vortex'), zone('burst'))),
        Cast('assassin_decoy', 'profession-echo', 11, 7, (zone('echo'), Receipt('action', 'volley', 'shadow-echo'))),
        Cast('assassin_flurry', 'dash', 11, 5, (Receipt('action', 'volley', 'dash', 3),),
             role='movement', travel=195),
        Cast('assassin_fan', 'fan', 11, 5, (projectile('fan', 5),)),
        Cast('assassin_cross', 'thrust', 11, 8, role='close-range'),
    )),
    'paladin': ('paladin_awakening', 'stamina', (
        Cast('paladin_normal_1', 'cut', role='normal'),
        Cast('paladin_rise', 'launch', 11, 5, (zone('pillar'),)),
        Cast('paladin_flame', 'wave', 11, 4, (projectile('wave'), zone('burst'))),
        Cast('paladin_vortex', 'profession-collapse', 11, 7, (zone('vortex'), zone('burst'))),
        Cast('paladin_charge', 'dash', 11, 5, (Receipt('action', 'volley', 'dash', 3), zone('rupture')),
             role='movement', travel=90),
        Cast('paladin_fall', 'plunge', 11, 7, (zone('plunge'),)),
        Cast('paladin_cross', 'profession-cross', 11, 6, (zone('beam', 2),)),
        Cast('paladin_blessing', 'profession-stance', 11, 8, (zone('ward'),),
             role='support', statuses=('professionBlessing', 'ward')),
    )),
}


STATE = """() => {
    const api = window.__ASHEN__, s = api?.snapshot(), c = s?.combat;
    if (!c) return null;
    const p = c.player;
    const art = api.art().find(a => a.uid === p.uid);
    const sprite = art?.sprite;
    const slots = Array.from(document.querySelectorAll('.hud > .hotbar [data-combat-slot]'))
        .filter(el => el.getClientRects().length > 0)
        .map(el => ({index: Number(el.dataset.combatSlot), move: el.dataset.combatSkill ?? null,
            key: el.querySelector('kbd')?.textContent, state: el.dataset.skillState ?? null,
            timer: el.querySelector('.slot-readout b')?.textContent ?? null}));
    return {scene: s.scene, room: s.campaign?.run?.room, t: c.time, paused: s.paused,
        training: c.training, classId: p.classId, profession: p.profession ?? null,
        x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, act: p.action?.id, phase: p.action?.phase, pose: p.pose,
        stamina: p.stamina, mana: p.mana, cooldowns: p.cooldowns, statuses: p.statuses,
        art: sprite && {texture: sprite.texture, frame: sprite.frame, clip: art.geometry.clip,
            action: art.action?.id, visible: sprite.visible},
        enemies: c.enemies.filter(e => !e.dead).map(e => ({id: e.uid, x: e.x, y: e.y, z: e.z, hp: e.hp})),
        slots};
}"""
EVENTS = "() => window.__ASHEN__.events().filter(e => e.actorId === 'player')"


def serve(route, archive):
    path = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
    root = archive if path.startswith('assets/') else archive / 'build'
    target = (root / path).resolve()
    if target.is_relative_to(root) and target.is_file():
        route.fulfill(path=target)
    else:
        route.fulfill(status=404, body='Missing ' + path)


def verify_bar(state, opening, awakening):
    slots = state['slots']
    moves = [cast.move for cast in opening[1:]]
    moves.insert(4, awakening)
    assert [(s['index'], s['key'], s['move']) for s in slots] == [
        (i, key, move) for i, (key, move) in enumerate(zip(SLOT_KEYS, moves))
    ], ('opening hotbar', slots, moves)
    equipped = [s['move'] for s in slots if s['move']]
    assert len(equipped) == len(set(equipped)), ('duplicate equipped skill', slots)
    assert all(s['state'] is None for s in slots), ('fresh hotbar is not ready', slots)


def verify_cast(cast, baseline, samples, events, resource_kind, slot):
    starts = [e for e in events if e['type'] == 'action' and e.get('phase') == 'start']
    family = 'light' if cast.role == 'normal' else 'cast'
    assert [(e.get('moveId'), e.get('kind')) for e in starts] == [(cast.move, family)], ('action start', starts)
    own = [e for e in events if e.get('moveId') == cast.move and e['id'] > starts[0]['id']]
    strikes = [e for e in own if e['type'] == 'action' and e.get('phase') == 'strike']
    assert [e.get('kind') for e in strikes] == [cast.strike], ('committed strike', strikes)
    # A delayed effect can land after an enemy hit interrupts the caster's
    # recovery. It still has to pass all release and outcome checks below.
    terminal = ('parry',) if cast.role == 'counter' else ('end', 'interrupted')
    assert any(e['type'] == 'action' and e.get('phase') in terminal and e['id'] > strikes[0]['id']
               for e in own), ('missing post-release transition', terminal)
    for needed in cast.receipts:
        actual = sum(e['type'] == needed.type and e.get('phase') == needed.phase
                     and (needed.kind is None or e.get('kind') == needed.kind) for e in own)
        assert actual >= needed.count, ('missing effect', needed, actual)
    if cast.element:
        flight = [e.get('element') for e in own if e['type'] == 'projectile' and e.get('phase') == 'release']
        assert flight and all(e == cast.element for e in flight), ('projectile element', flight)

    damage_events = own
    if cast.role == 'counter':
        caught = next(e for e in own if e['type'] == 'action' and e.get('phase') == 'parry')
        targets = {e['targetId'] for e in events if e['type'] == 'parry' and e['time'] == caught['time']}
        # The live retaliation uses the shared bell_counter damage carrier.
        damage_events = [e for e in events if e.get('moveId') == 'bell_counter' and
                         e['time'] == caught['time'] and e.get('targetId') in targets]
    hits = [e for e in damage_events if e['type'] == 'hit' and e.get('amount', 0) > 0]
    if cast.role == 'support':
        assert not hits, ('support dealt unexpected damage', hits)
    elif cast.role != 'reactive':
        assert hits, 'no damage on the real first-room pack'
    if hits:
        starting_hp = {e['id']: e['hp'] for e in baseline['enemies']}
        damaged = {e['id'] for s in samples for e in s['enemies'] if e['hp'] < starting_hp.get(e['id'], 0)}
        damaged.update(e['targetId'] for e in damage_events if e['type'] == 'kill')
        assert any(e['targetId'] in damaged for e in hits), ('hits without enemy health loss', hits)
    if cast.role == 'close-range':
        assert not any(e['type'] == 'projectile' for e in own), ('close-range art launched projectiles', own)
    for status in cast.statuses:
        assert baseline['statuses'].get(status, 0) <= 0, ('pre-existing status', status)
        assert any(s['statuses'].get(status, 0) > 0 for s in samples), ('status not applied', status)
    if 'shieldAway' in cast.statuses:
        assert samples[-1]['statuses'].get('shieldAway', 0) == 0, 'returned shield never re-equipped'
    if cast.life_cost:
        assert any(s['hp'] <= baseline['hp'] - ceil(baseline['maxHp'] * .14) for s in samples), 'life cost not paid'
        assert any(e['type'] == 'message' and e.get('kind') == 'fury-cost' for e in own), 'missing life cost receipt'
    if cast.launches:
        hit_targets = {e['targetId'] for e in hits}
        assert any(e['id'] in hit_targets and e['z'] > 10 for s in samples for e in s['enemies']), 'no target lifted'
        assert any(not e.get('data', {}).get('secondary') for e in hits), 'no direct launcher contact'
    elif cast.move == 'paladin_rise':
        assert all(e.get('data', {}).get('secondary') for e in hits), 'distant cast connected with the close blade'
        assert all(e['z'] <= 10 for s in samples for e in s['enemies']), 'secondary wake lifted a target'
    active = [s for s in samples if s.get('act') == cast.move]
    assert active and active[0]['phase'] == 'startup', ('missing first cast frame', active[:1])
    if cast.travel:
        # The grounded blade dashes can meet a blocking body before the full stride.
        travel = max(hypot(s['x'] - baseline['x'], s['y'] - baseline['y']) for s in active)
        assert travel >= cast.travel, ('movement did not happen', round(travel), cast.travel)
    drawing = [s['art'] for s in active if s['phase'] == 'active' and s.get('art')
               and s['art'].get('action') == cast.move and s['art']['visible']]
    idle = baseline['art']
    assert idle and idle['visible'] and any(
        (a['texture'], a['frame']) != (idle['texture'], idle['frame']) for a in drawing
    ), ('no visible action frame', idle, drawing)
    paid = baseline[resource_kind] - active[0][resource_kind]
    assert isclose(paid, cast.cost, abs_tol=.02), ('incorrect resource spend', resource_kind, paid, cast.cost)
    if slot is None:
        assert cast.move not in samples[-1]['cooldowns'], 'ordinary attack acquired a skill cooldown'
        assert not any(s['state'] == 'cooldown' for frame in samples for s in frame['slots']), 'ordinary attack cooled a hotbar slot'
        return hits, paid, None

    first_cooldown = active[0]['cooldowns'].get(cast.move, 0)
    last_cooldown = samples[-1]['cooldowns'].get(cast.move, 0)
    assert cast.cooldown - .08 <= first_cooldown <= cast.cooldown + .02, ('incorrect initial cooldown', first_cooldown, cast.cooldown)
    assert 0 < last_cooldown < first_cooldown, ('cooldown did not progress', first_cooldown, last_cooldown)
    start_slot = active[0]['slots'][slot]
    end_slot = samples[-1]['slots'][slot]
    for readout, remaining in ((start_slot, first_cooldown), (end_slot, last_cooldown)):
        assert (readout['move'], readout['state']) == (cast.move, 'cooldown'), ('missing cooldown readout', readout)
        # The HUD publishes about every 90 ms and rounds up to the next tenth.
        shown = float(readout['timer'] or 0)
        assert shown > 0 and -.02 <= shown - remaining <= .22, (
            'cooldown readout disagrees with combat', readout, remaining)
    assert float(end_slot['timer']) < float(start_slot['timer']), ('cooldown readout did not count down', start_slot, end_slot)
    assert all(s['state'] != 'cooldown' for s in active[0]['slots'] if s['index'] != slot), (
        'unrelated slot cooled down', active[0]['slots'])
    return hits, paid, {'initial': first_cooldown, 'remaining': last_cooldown, 'hud': end_slot['timer']}


def run(browser, args, job, key, near=False):
    awakening, resource, opening = OPENING[job]
    cast = opening[KEYS.index(key)]
    if near:
        cast = replace(cast, launches=True)
    case = f'{key}-near' if near else key
    slot = SLOT_KEYS.index(key) if key != 'J' else None
    folder = args.output / job
    folder.mkdir(parents=True, exist_ok=True)

    with browser.new_context(viewport={'width': 1280, 'height': 720}, reduced_motion='reduce',
                             service_workers='block') as context:
        page = context.new_page()
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
        page.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None)
        if args.archive:
            page.route(ORIGIN + '**', lambda route: serve(route, args.archive))
        page.goto(ORIGIN, wait_until='domcontentloaded')
        assert page.url == ORIGIN and '烬誓' in page.title(), (page.url, page.title())
        build = page.locator('[data-running-build]').get_attribute('data-running-build')
        assert build == args.expect_build, ('wrong build', build, args.expect_build)
        page.locator('#quickVault').click()
        page.locator(f'[data-class="{job}"]').click()
        page.locator('[data-difficulty=standard]').click()
        page.clock.install()
        page.clock.pause_at(page.evaluate('Date.now()') + 120)
        page.locator('#beginVault').click(force=True)
        for _ in range(180):
            page.clock.run_for(17)
            entry = page.evaluate(STATE)
            if entry and entry['scene'] == 'Dungeon' and entry['enemies'] and not entry['paused']:
                break
        assert entry and entry['scene'] == 'Dungeon' and entry['room'] == 'vault-1' and not entry['training'], ('not a live Vault', entry)
        assert len(entry['enemies']) == 8 and entry['t'] < .4, ('not the fresh first-room pack', entry)
        expected_job = job if awakening else None
        assert entry['profession'] == expected_job and entry['classId'] == ('mage' if resource == 'mana' else 'swordsman'), (
            'wrong player job', entry['profession'], entry['classId'])
        verify_bar(entry, opening, awakening)
        if job not in ('mage', 'elementalist'):
            page.keyboard.down('KeyD')
            if cast.move == 'paladin_rise':
                # On a 60 Hz boundary the same 233 ms walk can leave either
                # 101 or 108 px of space. Measure the gap before the paid edge.
                for _ in range(24):
                    page.clock.run_for(17)
                    stance = page.evaluate(STATE)
                    gap = min(e['x'] for e in stance['enemies']) - stance['x']
                    if gap <= (78 if near else 125):
                        break
                assert (66 <= gap <= 78 if near else 112 <= gap <= 125), ('wrong starting separation', gap)
            else:
                page.clock.run_for(233)
            page.keyboard.up('KeyD')
        baseline = page.evaluate(STATE)
        assert not baseline.get('act') and baseline['hp'] == baseline['maxHp'], ('pre-cast state changed', baseline)
        event_cursor = max((e['id'] for e in page.evaluate(EVENTS)), default=0)

        page.keyboard.press(('Key' if key.isalpha() else 'Digit') + key)
        samples = []
        shots = []
        previous = 0
        # Keep the original six capture times. The denser read-only samples also see
        # short startup frames and brief statuses that a capture could miss.
        for delay in sorted(set(range(17, 240, 17)) | set(range(250, 2201, 50)) | set(SCREENSHOT_TIMES)):
            page.clock.run_for(delay - previous)
            previous = delay
            state = page.evaluate(STATE)
            samples.append(state)
            if delay in SCREENSHOT_TIMES and not args.quick:
                file = f'{case}-{delay}.jpg'
                page.screenshot(path=folder / file, type='jpeg', quality=91)
                shots.append(dict(file=file, t=state['t'], x=state['x'], move=state.get('act'),
                                  count=len(state['enemies'])))

        events = [e for e in page.evaluate(EVENTS) if e['id'] > event_cursor]
        receipt = dict(build=build, title=page.title(), url=page.url, job=job, key=key, case=case, move=cast.move, role=cast.role,
                       slots=entry['slots'], baseline=baseline, samples=samples, shots=shots, errors=errors, events=events)
        try:
            hits, spent, cooldown = verify_cast(cast, baseline, samples, events, resource, slot)
            assert not errors and not page.locator('.fatal-message').count(), ('browser errors', errors)
            receipt.update(hits=len(hits), targets=len({e['targetId'] for e in hits}),
                           resource={'kind': resource, 'spent': spent}, cooldown=cooldown)
        except AssertionError as failure:
            receipt['failure'] = str(failure)
            raise
        finally:
            (folder / f'{case}.json').write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n')
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, help='Frozen build/ and assets/ directories to replay in isolation.')
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--chromium', required=True)
    parser.add_argument('--expect-build', required=True)
    parser.add_argument('--job', action='append', choices=OPENING)
    parser.add_argument('--keys', default=KEYS)
    parser.add_argument('--quick', action='store_true', help='Run the same assertions without JPEG capture.')
    args = parser.parse_args()
    if not args.keys or len(set(args.keys)) != len(args.keys) or set(args.keys) - set(KEYS):
        parser.error(f'--keys must be a nonempty selection without duplicates from {KEYS}')
    if args.archive:
        args.archive = args.archive.resolve()
        if not (args.archive / 'build' / 'index.html').is_file() or not (args.archive / 'assets').is_dir():
            parser.error('--archive requires build/index.html and assets/')
    args.output.mkdir(parents=True, exist_ok=True)
    jobs = args.job or OPENING
    cases = [(job, key, False) for job in jobs for key in args.keys]
    if 'paladin' in jobs and 'U' in args.keys:
        cases.append(('paladin', 'U', True))
    failures = []
    with sync_playwright() as pw, pw.chromium.launch(executable_path=args.chromium, args=['--use-angle=metal']) as browser:
        for job, key, near in cases:
            try:
                result = run(browser, args, job, key, near)
                print(job, result['case'], result['move'], result['hits'], result['targets'], result['errors'], flush=True)
            except AssertionError as failure:
                case = f'{key}-near' if near else key
                failures.append(f'{job} {case}: {failure}')
                print(f'FAIL {failures[-1]}', flush=True)
    if failures:
        raise SystemExit(f'{len(failures)} cast checks failed. See the replay receipts in {args.output}.')
    print(f'{len(cases)} cast checks passed. Receipts in {args.output}.')


if __name__ == '__main__':
    main()
