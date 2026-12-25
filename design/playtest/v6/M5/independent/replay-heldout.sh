#!/bin/sh
# Run in a fresh or unmodified checkout with its offline assets and dependencies installed.
# Keep old files: calibration (7) and the two confirming holdouts have separate summaries.
set -eu
: "${M4_FROZEN:?set M4_FROZEN to an extracted M4 c08c364 source tree including offline assets and dependencies}"
: "${M5_FROZEN:?set M5_FROZEN to the final frozen M5 source tree, with offline assets and dependencies}"
D=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
python3 "$D/runtime-fingerprint.py" "$M4_FROZEN" baseline-m4 --verify
python3 "$D/runtime-fingerprint.py" "$M5_FROZEN" candidate-final
CAMPAIGN_ROOT="$M5_FROZEN" node "$D/boss-audit.mjs" setup 7 candidate-final
for n in 7 23 71; do
  # Historical raw starter runs for 7/23/71 and calibration route run were sealed before release; do not rewrite them.
  if [ ! -f "$D/baseline-$n.json" ]; then CAMPAIGN_ROOT="$M4_FROZEN" node "$D/boss-audit.mjs" run "$n" baseline; fi
  if [ ! -f "$D/baseline-story-route-$n.json" ]; then CAMPAIGN_ROOT="$M4_FROZEN" node "$D/route-profile.mjs" "$n" baseline-story-route; fi
  CAMPAIGN_ROOT="$M5_FROZEN" node "$D/boss-audit.mjs" run "$n" candidate-final
  CAMPAIGN_ROOT="$M5_FROZEN" node "$D/route-profile.mjs" "$n" candidate-story-route-final
done
python3 "$D/runtime-fingerprint.py" "$M5_FROZEN" candidate-final --verify
python3 "$D/runtime-fingerprint.py" "$M4_FROZEN" baseline-m4 --verify
for arm in baseline candidate-final; do
  python3 "$D/summarize.py" "$arm" 7 --output-tag "$arm-calibration"
  python3 "$D/summarize.py" "$arm" 23 71 --output-tag "$arm-holdout"
  python3 "$D/summarize.py" "$arm" 7 23 71 --output-tag "$arm-all"
done
for arm in baseline-story-route candidate-story-route-final; do
  python3 "$D/route-summary.py" "$arm" 7 --output-tag "$arm-calibration"
  python3 "$D/route-summary.py" "$arm" 23 71 --output-tag "$arm-holdout"
  python3 "$D/route-summary.py" "$arm" 7 23 71 --output-tag "$arm-all"
done
python3 "$D/compare-heldout.py"
