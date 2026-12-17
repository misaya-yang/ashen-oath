"""Drive the production page with keyboard/touch. Observe only the public diagnostic & master PCM."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

METER = """(() => {
  const original = AudioNode.prototype.connect;
  let tap, peak = 0, blocks = 0;
  const samples = new Float32Array(4096);
  AudioNode.prototype.connect = function(out, ...args) {
    const result = original.call(this, out, ...args);
    if (out === this.context.destination) {
      if (!tap || tap.context !== this.context) {
        tap = this.context.createAnalyser(); tap.fftSize = samples.length;
      }
      original.call(this, tap);
    }
    return result;
  };
  function sample(){
    if(tap && tap.context.state === 'running') {
      tap.getFloatTimeDomainData(samples);
      for (const v of samples) peak = Math.max(peak,Math.abs(v));
      blocks += 1;
    }
    requestAnimationFrame(sample);
  }
  window.readMeter = () => ({peak,blocks});
  window.resetMeter = () => { peak=0; blocks=0; };
  requestAnimationFrame(sample);
})();"""


def peak(page, duration=365):
    page.wait_for_timeout(duration)
    reading = page.evaluate('readMeter()')
    assert reading['blocks'] > 3, reading
    return reading['peak']


def scene(page, name):
    page.wait_for_function("(scene) => window.__ASHEN__?.snapshot().scene === scene", arg=name)
    page.wait_for_timeout(400)


def pause(page, value, touch=False):
    if not touch:
        page.keyboard.press("Escape")
    else:
        page.locator('.touch-pause' if value else '.pause-travel > .primary').tap()
    page.wait_for_function("v => window.__ASHEN__.snapshot().paused === v", arg=value)
    page.locator('.pause-content').wait_for(state='visible' if value else 'hidden')
    page.wait_for_timeout(265)


def setting(page, channel, value):
    slider = page.locator(f'[data-mix={channel}Volume]')
    slider.fill(str(value))
    page.wait_for_function("([key,val]) => window.__ASHEN__.snapshot().campaign.settings[key]===val",
                           arg=[channel+'Volume', value])
    assert slider.get_attribute("aria-valuetext") == str(value)+'%'


def in_bounds(page, selector):
    return page.locator(selector).evaluate(
        """el => {
          const b=el.getBoundingClientRect();
          return b.top>=-1 && b.left>=-1 && b.bottom<=innerHeight+1 && b.right<=innerWidth+1;
        }""")


def shot(page, name):
    page.screenshot(path=opt.output/(name+'.jpg'), quality=88)


def fresh(browser, size, touch=False):
    page = browser.new_page(viewport={'width':size[0], 'height':size[1]},
                            has_touch=touch, is_mobile=touch)
    page.set_default_timeout(15000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(METER)
    page.goto(opt.url)
    page.locator('#quickVault').wait_for()
    page.wait_for_timeout(270)
    return page


def desktop(browser):
    page = fresh(browser, (1280,720))
    page.evaluate('resetMeter()')
    page.locator("#practiceGame").click()
    report['menu'] = peak(page)
    assert .001 < report['menu'] < .999, report
    page.locator('[data-practice-class=mage]').click()
    scene(page,'Training')
    page.keyboard.press('KeyU',delay=65)
    arc = page.locator('.cooldown-arc').first
    arc.wait_for()
    angle = "() => document.querySelector('.cooldown-arc')?.style.getPropertyValue('--cooling')"
    # Count actual combat time, not time spent loading shaders, in hitstop,
    # or sharing the GPU with another process. Check the same cast and both
    # representations of its remaining cooldown.
    sample = """() => {
      const game = window.__ASHEN__.snapshot().combat;
      const ring = document.querySelector('.cooldown-arc');
      const slot = ring.parentElement;
      const move = slot.dataset.combatSkill;
      return {move, time: game.time, seconds: game.player.cooldowns[move],
              label: Number(slot.querySelector('.slot-readout b').textContent),
              angle: parseFloat(ring.style.getPropertyValue('--cooling'))};
    }"""
    first = page.evaluate(sample)
    page.wait_for_function("t => window.__ASHEN__.snapshot().combat.time >= t + 0.4",arg=first['time'],timeout=5000)
    second = page.evaluate(sample)
    assert first['move'] == second['move'], (first,second)
    assert first['seconds'] > second['seconds'] > 0, (first,second)
    assert first['angle'] > second['angle'] > 0, (first,second)
    assert abs(second['angle']-first['angle']*second['label']/first['label']) < .11, (first,second)
    report['cooldown'] = [first,second]
    pause(page,True)
    paused = page.evaluate(angle)
    shot(page,'training-pause')
    assert page.locator('.pause-content').evaluate('el=>el.parentNode.scrollHeight <= el.parentNode.clientHeight+1')
    setting(page,'music',0)
    setting(page,'effects',0)
    page.wait_for_timeout(740)
    assert page.evaluate(angle) == paused, paused
    page.locator('[data-mix=effectsVolume]').focus()
    pause(page,False)
    page.wait_for_timeout(550)
    page.evaluate('resetMeter()')
    page.keyboard.press('KeyJ',delay=65)
    report['zero'] = peak(page,860)
    assert report['zero'] < .0001, report
    pause(page,True)
    page.evaluate('resetMeter()')
    setting(page,'effects',50)
    report['preview50'] = peak(page,410)
    page.evaluate('resetMeter()')
    setting(page,'effects',100)
    report['preview100'] = peak(page,410)
    assert .22 < report['preview50']/report['preview100'] < .28, report
    mute = page.get_by_role('checkbox',name='静音',exact=True)
    mute.check()
    page.wait_for_timeout(490)
    page.evaluate('resetMeter()')
    setting(page,'music',61)
    report['muted'] = peak(page)
    assert report['muted'] < .0001, report
    setting(page,'music',0)
    mute.uncheck()
    pause(page,False)
    page.wait_for_timeout(480)
    page.evaluate('resetMeter()')
    page.keyboard.press("KeyJ",delay=65)
    report['effects'] = peak(page,720)
    assert .001 < report['effects'] < .999, report
    pause(page,True)
    setting(page,'effects',0)
    setting(page,'music',100)
    pause(page,False)
    page.wait_for_timeout(435)
    page.evaluate('resetMeter()')
    report['music'] = peak(page,1330)
    assert .001 < report['music'] < .999, report
    assert not page.evaluate("localStorage.getItem('ashen_oath_v2')")
    page.close()


def persistence(browser):
    page = fresh(browser, (1280,720))
    page.locator('#newGame').click()
    page.locator('[data-class=mage]').first.click()
    page.locator('#beginJourney').click()
    scene(page,'Town')
    pause(page,True)
    setting(page,'effects',36)
    setting(page,'music',0)
    page.get_by_role('checkbox',name='静音',exact=True).check()
    page.reload()
    page.locator('#continueGame').click()
    scene(page,'Town')
    pause(page,True)
    assert page.locator('[data-mix=effectsVolume]').input_value() == '36'
    assert page.locator('[data-mix=musicVolume]').input_value() == '0'
    assert page.get_by_role('checkbox',name='静音',exact=True).is_checked()
    page.get_by_role("button", name="前往独立演武场").click()
    scene(page,'Training')
    pause(page,True)
    setting(page,'music',72)
    assert page.evaluate("JSON.parse(localStorage.getItem('ashen_oath_v2')).settings.musicVolume") == 0
    report['saveReloadAndTrainingIsolation'] = True
    page.close()


def mobile(browser, size):
    width,height = size
    page = fresh(browser, size, True)
    for selector in ('#quickVault','#newGame','#continueGame','#practiceGame','.backup-entry'):
        assert in_bounds(page,selector), (size,selector)
    shot(page,f'title-{width}')
    page.locator('#quickVault').tap()
    page.locator('[data-class=mage]').first.tap()
    page.locator('#beginVault').tap()
    scene(page,'Dungeon')
    assert in_bounds(page,'.touch-pause')
    pause(page,True,True)
    shot(page,f'pause-{width}')
    body = page.locator('.native-pause .modal-body')
    dims = body.evaluate('el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]')
    assert dims[1] <= dims[0]+1, (size,dims)
    setting(page,'effects',40)
    page.set_viewport_size({'width':height,'height':width})
    page.wait_for_timeout(330)
    assert page.locator('[data-mix=effectsVolume]').input_value() == '40'
    pause(page,False,True)
    assert in_bounds(page,'.touch-pause')
    report[f'portraitOrLandscape{width}'] = dims
    page.close()


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--url',default='http://localhost:8080/')
    args.add_argument('--chromium',required=True)
    args.add_argument('--output',type=Path,required=True)
    opt = args.parse_args()
    opt.output.mkdir(parents=True,exist_ok=True)
    errors = []
    report = {'errors': errors}
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=opt.chromium,headless=True,
                               args=['--mute-audio','--use-angle=metal','--autoplay-policy=no-user-gesture-required'])
        report['browser'] = b.version
        try:
            desktop(b)
            persistence(b)
            for size in ((844,390),(390,844),(568,320),(320,568)):
                mobile(b,size)
            assert not errors, errors
        finally:
            print(json.dumps(report, ensure_ascii=False))
            (opt.output/'mix.json').write_text(json.dumps(report, ensure_ascii=False,indent=2)+'\n')
            b.close()
