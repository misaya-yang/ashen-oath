"""Blind-label grayscale originals (AB order, no annotations/solution in reader-visible filenames).
This is a held-frame inspection tool, not a formal human-subject study.
Usage: python prepare-visual-read.py after-*.png (supply >=4 receipt-backed genuine images)."""
import argparse, hashlib, json, random
from pathlib import Path
from PIL import Image
import numpy as np
from collections import defaultdict
home=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('images',nargs='*',type=Path);args=parser.parse_args()
# Include harmless moments and the outside-the-weapon-footprint second-entry frame.
# Never give the inspector source/scene names before they record their observations.
required=[(scene,key) for scene in ('marshal','guard','portrait','guard-portrait') for key in ('opening-visible','tell-late')]
required+=[('guard','second-entry'),('guard','second-guard'),('guard-portrait','second-entry'),('guard-portrait','second-guard')]
paths=args.images or [home/f'after-{sc}-{key}.png' for sc,key in required]
if not args.images and any(not p.is_file() for p in paths):raise SystemExit('Waiting for full preregistered mix, including harmless and pre-guard controls: '+str([p.name for p in paths if not p.is_file()]))
raw={f.name:f for f in paths}
sidecars={}
for path in home.glob('after-*-events.json'):
    data=json.loads(path.read_text())
    for frame in data.get('captures',[]):
        sidecars[frame['file']]=(data,frame)
if len(raw)<4 or any(k not in sidecars for k in raw):raise SystemExit('Need >=4 unique real after captures with original sidecars')
digests={name:hashlib.sha256(p.read_bytes()).hexdigest() for name,p in raw.items()}
seed=int(hashlib.sha256(''.join(sorted(digests.values())).encode()).hexdigest(),16)
order=sorted(raw);random.Random(seed).shuffle(order)
qa=json.loads((home/'control-frames.json').read_text())['frames']
for n in raw:
 if n.endswith('-opening-visible.png') and (not qa[n]['painted'] or qa[n]['pendingZones']):raise SystemExit('Reject unpainted or threatening control '+n)
dst=home/'silent-gray-v2';dst.mkdir(exist_ok=True);key=[]
for i,n in enumerate(order,1):
    source,frame=sidecars[n];assert frame.get('muted') is True
    im=np.asarray(Image.open(raw[n]).convert('RGB'),dtype=np.float32);lum=np.rint(np.dot(im[:,:,:3],[.2126,.7152,.0722])).clip(0,255).astype('uint8')
    alias=f'held-{i:02d}.png';Image.fromarray(lum).save(dst/alias,optimize=True)
    key.append({'label':alias,'source':n,'sha256':digests[n],'time':frame['time'],'camera':frame['cam'],'muted':True})
(home/'silent-gray-v2-key.json').write_text(json.dumps(key,ensure_ascii=False,indent=2)+'\n')
print('Review only the unlabeled whole frames in',dst,': mark threat position, what you would do, visible cues, occlusions or inability to decide.')
