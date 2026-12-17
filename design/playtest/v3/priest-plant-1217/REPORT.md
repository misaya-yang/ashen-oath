# Priest: planted four-hit chain

Baseline 198ed30 (CWa__ODn), candidate wM1uV_YJ. Production, clean new journeys, same Chrome viewport and training stage; move toward a live dummy with normal keys, then release all directions and tap J four times. The browser never writes the save or changes the simulator. No JS/HTTP errors. Replay: tests/v4/priest-plant-browser.py.

- Near-target run: baseline world X 427.30 → 481.67 (+54.37); candidate 447.24 → 447.24 (+0.00). Initial X differs because the script approaches the moving live enemy to approximately the same gap. Both took a further real 53.25-pixel step when A was deliberately held. Neutral casting at broader range does not gain reach just because it is the next chain step.
- Both near-target runs had four confirmed physical hits (28/25/28/19). Last hit at world z120 in baseline held the overhead cel even after damage; candidate at z62.69 played frame 3 (falling hammer) after frames 6/15 (brace and lift), then 8/0 (follow and reset). The fall interval—not the elevated wind-up or an artificial radius—sweeps over the body. The second pass brings ordinary targets in slightly; the real uppercut has less horizontal throw and lower lift. An earlier medium-gap replay saw only two contacts without sliding, so this is not a guaranteed damage chain outside real range.
- Neutral X/Y correction is gone. A direction held at input still provides the old directed step; sprint, abilities and save values are untouched. The old 107px moving-reach regression now explicitly holds D, preserving both damage and real movement assertions; the separate planted chain asserts no X change and existing authored near contact.

![Fourth stage actual playback](drop-receipt.jpg)
