from pathlib import Path
import json, hashlib, sys
from PIL import Image
here=Path(__file__).resolve().parent
h=lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
sessions=[];shas={};bases={'before':'40be7aac430c2b1b6904e086c572daae531dc071567faab83ac2be9f7eaa7e00','after':'f4b4d450b3869b8ab1e7a5825782bc372b372e4bf416f3b3cd54ae8cfe298ea0'}
for n in sorted(here.glob('*-events.json')):
 m=json.loads(n.read_text()); prefix=m['phase']; errors={k:m[k] for k in ('errors','failed','shaderMessages','outbound') if len(m[k])}
 release='5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f'
 expected=release if n.name.startswith(('rsi-after','layout-after','fixed-ticks-')) else bases[prefix]
 if m['build'].get('sha256')!=expected:raise RuntimeError(f'{n}: bad delivered code: {m["build"]}')
 for x in m['captures']:
  p=here/x['file'];shas[p.name]={'sha256':h(p),'storageBytes':p.stat().st_size,'timeS':x['time'],'totalLiving':x['alive'],'onCamera':x['onCamera'],'inVisibleAperture':x['inAperture'],'muted':x['muted'],'pixelDimensions':Image.open(p).size}
 sessions.append({'sourceLog':n.name,'scene':m['sc'],'game':m['build'],'imageCount':len(m['captures']),'errors':errors,'renderer':m['captures'][0]['renderer'] if m['captures'] else None})
d={'note':'All frames are test-only, no personal save. No native frame-rate tests. Any first-tick frame rejected by the paint guard is preserved as negative QA, not a visual pass. Screenshots in this index are full untampered browser rasters. Device: local Air; browser backend: see per-session renderer, not Metal/native-driver benchmark.','sourceBuilds':{**bases,'post-readability-fixes':'5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f'},'sessions':sessions,'screenshots':shas,'imageBytes':sum(v['storageBytes'] for v in shas.values())}
(here/'capture-index.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('sessions, raw images, bytes, errors:',len(sessions),len(shas),d['imageBytes'],[(s['sourceLog'],s['errors']) for s in sessions if s['errors']])
