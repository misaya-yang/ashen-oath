"""Replay ordinary J taps in the first Vault room, with an isolated save per take.

uv run --offline --with playwright --with pillow python tests/v3/campaign-chain-browser.py \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --archive work/arcs/base --expect-build PhFrKLmB --output work/arcs/chain/before
"""

import argparse
from dataclasses import dataclass
import json
from pathlib import Path
from urllib.parse import unquote, urlparse

from PIL import Image, ImageDraw
from playwright.sync_api import Browser, Page, Route, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
ORIGIN = 'http://localhost:8080/'
PROFESSIONS = ('paladin', 'assassin', 'guardian', 'priest', 'elementalist', 'swordsman', 'mage')
DEFAULT_CASES = ('walk-fast', 'walk-paced', 'sprint-fast')


@dataclass(frozen=True)
class Scenario:
    spacing: int
    taps: int
    sprint: bool = False


SCENARIOS = {
    'walk-fast': Scenario(4, 18),
    'walk-paced': Scenario(18, 8),
    'sprint-fast': Scenario(4, 18, sprint=True),
    'walk-slow': Scenario(51, 5),
}

READ = """after => {
  const game=window.__ASHEN__, view=game.snapshot(), c=view.combat, p=c?.player;
  const drawn=p&&game.art().find(actor=>actor.uid==='player');
  return {scene:view.scene,difficulty:view.campaign?.difficulty,route:view.campaign?.route,
    room:view.campaign?.run?.room,profession:view.campaign?.profession??view.campaign?.classId,
    training:view.training,paused:view.paused,time:c?.time,combo:c?.combo,hitstop:c?.hitstop,
    player:p&&{x:p.x,y:p.y,z:p.z,dir:p.dir,pose:p.pose,hp:p.hp,stagger:p.stagger,action:p.action},
    render:drawn&&{texture:drawn.sprite?.texture,frame:drawn.sprite?.frame,
      geometryFrame:drawn.geometry.frame,scale:drawn.geometry.scale,x:drawn.sprite?.x,y:drawn.sprite?.y,
      sx:drawn.sprite?.scaleX,sy:drawn.sprite?.scaleY,flipX:drawn.sprite?.flipX},
    enemies:c?.enemies.filter(e=>!e.dead&&!e.statuses.temporary)
      .map(e=>({id:e.uid,kind:e.definitionId,x:e.x,y:e.y,z:e.z,hp:e.hp,phase:e.action?.phase})),
    events:game.events().filter(e=>e.id>after),
  };
}"""


class Take:
    def __init__(self, page: Page, folder: Path, all_frames: bool):
        self.page = page
        self.folder = folder
        self.all_frames = all_frames
        self.frame = 0
        self.events = []
        self.cursor = -1
        self.keys = set()
        self.inputs = []
        self.samples = []
        self.actions = []
        self.shots = []
        self.filmed = {}

    def input(self, key: str, pressed: bool) -> None:
        if pressed:
            self.page.keyboard.down(key)
            self.keys.add(key)
        else:
            self.page.keyboard.up(key)
            self.keys.remove(key)
        self.inputs.append({'frame': self.frame, 'key': key, 'down': pressed})

    def advance(self) -> None:
        # Integer milliseconds with cumulative error < 1 ms from 60 Hz.
        before = round(self.frame * 1000 / 60)
        self.frame += 1
        self.page.clock.run_for(round(self.frame * 1000 / 60) - before)

    def sample(self) -> dict:
        data = self.page.evaluate(READ, self.cursor)
        data.update(sample=self.frame, held=sorted(self.keys))
        new_events = data.pop('events')
        for event in new_events:
            event['sample'] = self.frame
            if event.get('actorId') == 'player' and event['type'] == 'action' and event.get('phase') == 'start':
                self.actions.append({**event, 'frames': [], 'hitWhileCurrent': False})
        if new_events:
            self.cursor = max(event['id'] for event in new_events)
            self.events.extend(new_events)
        return data

    def screenshot(self, sample: dict, name: str, action: dict | None = None) -> None:
        file = f'{name}.jpg'
        self.page.screenshot(path=self.folder / file, type='jpeg', quality=90, timeout=10000)
        self.shots.append({'file': file, 'sample': sample['sample'], 'time': sample['time'],
                           'render': sample.get('render'), 'action': action})

    def record(self) -> None:
        self.advance()
        data = self.sample()
        self.samples.append(data)
        action = (data.get('player') or {}).get('action')
        if self.all_frames and data.get('time') is not None:
            self.screenshot(data, f'frame-{self.frame:03}', action)
        if not action or not self.actions or not data.get('render'):
            return
        entry = self.actions[-1]
        if entry['moveId'] != action['id']:
            return
        # A projectile may hit after its caster has already left this action.
        # Retain those hit events by move ID without guessing a cast instance.
        entry['hitWhileCurrent'] |= action['hit']
        render = data['render']
        pose = {'phase': action['phase'], 'texture': render['texture'], 'frame': render['frame']}
        if pose in entry['frames']:
            return
        entry['frames'].append(pose)
        if self.all_frames:
            return
        filmed = self.filmed.setdefault(action['id'], [])
        if len(filmed) < 7 and pose not in filmed:
            filmed.append(pose)
            self.screenshot(data, f'{self.frame:03}-{action["id"]}-{action["phase"]}', action)


def route_build(route: Route, build: Path, assets_root: Path) -> None:
    path = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
    target = (assets_root if path.startswith('assets/') else build) / path
    if target.is_file():
        route.fulfill(path=target)
    else:
        route.fulfill(status=404, body=f'Missing {path}')


def enter_vault(page: Page, profession: str, expected_build: str | None) -> str:
    page.goto(ORIGIN, wait_until='networkidle')
    build = page.locator('[data-running-build]').get_attribute('data-running-build')
    assert build and (expected_build is None or build == expected_build), (build, expected_build)
    page.get_by_role('button', name='直入暮灯地窟', exact=False).click()
    page.locator(f'[data-class="{profession}"]').click()
    page.locator('[data-difficulty="standard"]').click()
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()') + 90)
    # Click through the normal UI while the timeline is frozen. Waiting for
    # actionability's animation frames would advance the opening encounter.
    page.locator('#beginVault').click(force=True)
    for _ in range(120):
        page.clock.run_for(17)
        if page.evaluate("""() => {
            const game=window.__ASHEN__, s=game.snapshot();
            return s.scene==='Dungeon' && !s.paused && s.combat?.enemies.length
              && game.art().some(actor=>actor.uid==='player');
        }"""):
            return build
    raise AssertionError('The real title shortcut did not draw the first Vault encounter')


def approach(take: Take, sprint: bool) -> dict:
    take.input('KeyD', True)
    if sprint:
        for _ in range(3):
            take.advance()
        take.input('KeyD', False)
        for _ in range(3):
            take.advance()
        take.input('KeyD', True)
    for _ in range(30):
        take.advance()
        sample = take.sample()
        p = sample['player']
        front = [e for e in sample['enemies'] if 0 < e['x'] - p['x'] <= 100 and abs(e['y'] - p['y']) < 36]
        if front and p['dir'] == 1 and p['stagger'] <= 0:
            return sample
    raise AssertionError('Walking forward never brought a live enemy into the initial lane and range')


def summarize(actions: list[dict], events: list[dict]) -> dict:
    lights = [a for a in actions if a['kind'] == 'light']
    frames = {}
    for action in lights:
        art = frames.setdefault(action['moveId'], {})
        for frame in action['frames']:
            art.setdefault(frame['phase'], set()).add(f'{frame["texture"]}/{frame["frame"]}')
    return {
        'moves': [a['moveId'] for a in lights],
        'actionSamples': [a['sample'] for a in lights],
        'distinctMoves': list(frames),
        'artByMoveAndPhase': {move: {p: sorted(s) for p, s in art.items()} for move, art in frames.items()},
        'outgoingHits': [e for e in events if e['type'] == 'hit' and e.get('actorId') == 'player'],
        'incomingHits': [e for e in events if e['type'] == 'hit' and e.get('targetId') == 'player'],
        'interruptionSamples': [e['sample'] for e in events if e['type'] == 'action'
                                and e.get('actorId') == 'player' and e.get('phase') == 'interrupted'],
    }


def verify_chain(receipt: dict) -> None:
    profession, case, result = (receipt[key] for key in ('profession', 'case', 'summary'))
    assert receipt['tapsSent'] == receipt['plannedTaps'], (profession, case, receipt['tapsSent'])
    if case == 'walk-slow':
        return
    if profession == 'mage':
        opening = ['mage_spark', 'mage_twin', 'mage_orb']
    else:
        stem = 'ground' if profession == 'swordsman' else f'{profession}_normal'
        opening = [f'{stem}_{stage}' for stage in (1, 2, 3)]
    expected = opening
    if case == 'sprint-fast' and profession not in ('mage', 'elementalist'):
        expected = ['sword_lunge', *opening]
        assert result['moves'].count('sword_lunge') == 1, (profession, case, result['moves'])
    assert result['moves'][:len(expected)] == expected, (profession, case, result['moves'], expected)
    contacts = [tuple(result['artByMoveAndPhase'][move].get('active', ())) for move in opening]
    assert all(contacts) and len(set(contacts)) == len(opening), (profession, case, contacts)
    assert not any(action['kind'] == 'charge' for action in receipt['actions']), (profession, case)


def montage(takes: list[tuple[Path, dict]], destination: Path) -> None:
    width, height, caption = 426, 240, 50
    rows = []
    for folder, receipt in takes:
        for move in receipt['summary']['distinctMoves']:
            pictures = [s for s in receipt['shots'] if s.get('action') and s['action']['id'] == move]
            first = {phase: next((s for s in pictures if s['action']['phase'] == phase), None)
                     for phase in ('startup', 'active', 'recovery')}
            rows.append((folder, receipt, move, first))
    if not rows:
        return
    canvas = Image.new('RGB', (3 * width, len(rows) * (height + caption)), '#0c1621')
    draw = ImageDraw.Draw(canvas)
    for row, (folder, receipt, move, first) in enumerate(rows):
        y = row * (height + caption)
        hits = sum(e.get('moveId') == move for e in receipt['summary']['outgoingHits'])
        draw.text((10, y + 7), f"{receipt['build']}  {receipt['profession']}  {receipt['case']}  {move}  hits={hits}",
                  fill='#f9e8d1')
        for column, (phase, shot) in enumerate(first.items()):
            x = column * width
            label = phase
            if shot:
                render = shot['render']
                label = f"{phase} · sample {shot['sample']} · {render['texture']}:{render['frame']}"
                with Image.open(folder / shot['file']) as frame:
                    canvas.paste(frame.resize((width, height), Image.Resampling.LANCZOS), (x, y + caption))
            else:
                label += ' · not observed'
            draw.text((x + 10, y + 29), label, fill='#bfdeea')
    canvas.save(destination, quality=88, method=6)


def record(browser: Browser, args: argparse.Namespace, profession: str, case: str) -> dict:
    folder = args.output / profession / case
    folder.mkdir(parents=True, exist_ok=True)
    scenario = SCENARIOS[case]
    errors = []
    with browser.new_context(viewport={'width': 1280, 'height': 720}, service_workers='block') as context:
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda req: errors.append([req.failure, req.url]))
        page.on('response', lambda res: errors.append([res.status, res.url]) if res.status >= 400 else None)
        if args.build or args.archive:
            assets = args.archive or ROOT
            build = args.build or assets / 'build'
            page.route(ORIGIN + '**', lambda route: route_build(route, build, assets))
        build_id = enter_vault(page, profession, args.expect_build)
        take = Take(page, folder, args.all_frames)
        spawn = take.sample()
        assert spawn['scene'] == 'Dungeon' and spawn['route'] == 'dungeon' and not spawn['training'], spawn
        assert spawn['room'] == 'vault-1' and spawn['difficulty'] == 'standard' and spawn['profession'] == profession, spawn
        assert spawn['enemies'] and not spawn['paused'], spawn
        initial = approach(take, scenario.sprint)
        take.screenshot(initial, 'before-input')
        start = take.frame
        for frame in range((scenario.taps - 1) * scenario.spacing + 24):
            slot, offset = divmod(frame, scenario.spacing)
            if slot < scenario.taps and offset == 0:
                take.input('KeyJ', True)
            if slot < scenario.taps and offset == 2:
                take.input('KeyJ', False)
            take.record()
            if take.samples[-1]['scene'] != 'Dungeon' or (take.samples[-1].get('player') or {}).get('hp', 0) <= 0:
                break
        for key in sorted(take.keys):
            take.input(key, False)
        receipt = {
            'build': build_id, 'profession': profession, 'case': case, 'renderer': page.evaluate('window.__ASHEN__.renderer()'),
            'spawn': spawn, 'beforeInput': initial, 'spacingMs': round(scenario.spacing * 1000 / 60),
            'plannedTaps': scenario.taps, 'firstTapFrame': start,
            'tapsSent': sum(event['down'] and event['key'] == 'KeyJ' for event in take.inputs),
            'inputs': take.inputs, 'events': take.events, 'samples': take.samples, 'actions': take.actions,
            'shots': take.shots, 'summary': summarize(take.actions, take.events), 'errors': errors,
        }
        (folder / 'receipt.json').write_text(json.dumps(receipt, indent=2, ensure_ascii=False) + '\n')
    assert not errors, (case, profession, errors)
    assert receipt['summary']['moves'], (case, profession, receipt['actions'])
    montage([(folder, receipt)], folder / 'contact-sheet.webp')
    if args.compare_to:
        baseline = args.compare_to / profession / case
        before = json.loads((baseline / 'receipt.json').read_text())
        assert (before['profession'], before['case'], before['spacingMs'], before['plannedTaps']) == (
            profession, case, receipt['spacingMs'], receipt['plannedTaps'])
        montage([(baseline, before), (folder, receipt)], folder / 'comparison.webp')
    return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', required=True)
    parser.add_argument('--output', type=Path, required=True)
    build_source = parser.add_mutually_exclusive_group()
    build_source.add_argument('--archive', type=Path, help='Use assets/ and build/ from this snapshot.')
    build_source.add_argument('--build', type=Path, help='Use this build with the workspace assets/.')
    parser.add_argument('--expect-build')
    parser.add_argument('--profession', action='append', choices=PROFESSIONS)
    parser.add_argument('--case', action='append', choices=SCENARIOS)
    parser.add_argument('--check-chains', action='store_true',
                        help='Require the first three normal stages and one opening sprint strike when applicable.')
    parser.add_argument('--compare-to', type=Path, help='Pair screenshots with matching baseline receipts.')
    parser.add_argument('--all-frames', action='store_true', help='Also export every sampled screen at 60 Hz.')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    summary = []
    chain_failures = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium, args=['--use-angle=metal'])
        for profession in args.profession or PROFESSIONS:
            for case in args.case or DEFAULT_CASES:
                receipt = record(browser, args, profession, case)
                result = {k: receipt[k] for k in ('build', 'profession', 'case', 'spacingMs', 'tapsSent')}
                result.update(receipt['summary'])
                summary.append(result)
                print(profession, case, ' '.join(result['moves']), f"hits={len(result['outgoingHits'])}",
                      f"hurt={len(result['incomingHits'])}", flush=True)
                (args.output / 'summary.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False) + '\n')
                if args.check_chains:
                    try:
                        verify_chain(receipt)
                    except AssertionError as error:
                        chain_failures.append(error.args[0])
        browser.close()
    assert not chain_failures, chain_failures


if __name__ == '__main__':
    main()
