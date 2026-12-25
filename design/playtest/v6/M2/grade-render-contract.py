"""Summarize shape-free ROI evidence, explicitly flag static HUD overlaps; no estimates for an unobservable bright percentile."""
import json
from pathlib import Path
h=Path(__file__).resolve().parent
out={}
for f in ['crowd-pixel-metrics.json','same-build-grade-metrics.json','marshal-pixel-metrics.json','same-build-marshal-grade-metrics.json']:
 d=json.loads((h/f).read_text())
 rows={}
 for k,v in d['regions'].items():
  conflict=('marshal' in f and k in ('far-center','far-wide','far-right'))
  rows[k]={'comparable':v['comparable'],'registeredR':v['r'],'YprimeP99PctDrop':v['p99_drop_pct'],'groundRelativeHighFrequencyPctChange':v['relative_hf_change_pct'] if k.startswith('floor-') else None,'registeredHighSampleCount':v['matched_highlight_px']['samples'],'highlightMedianPctDrop':None if conflict else v['matched_highlight_px']['median_drop_pct'],'userInterfaceOrForefrontMayOverlay':conflict}
 out[f]=rows
(h/'visual-metrics.json').write_text(json.dumps({'method':'Original preregistered ROI pairs, not cherry-picked. Matched Yprime>=140, n>=32, correlation>=.84, no HUD overlap. Median percentage change only when all requirements met. Compare ground high-frequency after normalizing brightness. Marshal center contains narrative HUD; right contains map/rim/actors, excluded from bright-pixel proof.','tables':out},indent=2)+'\n')
