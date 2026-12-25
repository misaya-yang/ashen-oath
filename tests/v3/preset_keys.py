"""Use the displayed control epoch for *comparative* tapes on pristine old/new builds.

The deliberate-controls and seven-profession release gates intentionally use hard-coded
native keys instead. Looking up a preset there would mask a broken new default.
"""
from typing import NamedTuple

class Preset(NamedTuple):
    awakening: str
    dodge: str
    jump: str

def preset_keys(page):
    # Older bundles don't all expose data-combat-slot; before the optional
    # auxiliary bar existed the fifth hot-slot was already the awakening.
    shell = page.locator('.hotbar:visible').first
    shell.wait_for(state='visible')
    slot = shell.locator('[data-combat-slot="4"] kbd')
    if not slot.count():
        slot = shell.locator('.hot-slot kbd').nth(4)
    key = slot.first.inner_text().strip()
    if key == 'G': return Preset('KeyG','ShiftLeft','Space')
    if key in ('Space','空格','␣'): return Preset('Space','KeyL','KeyK')
    raise AssertionError(f'Unknown default layout {key!r}; benchmark requires an isolated unmodified profile')
