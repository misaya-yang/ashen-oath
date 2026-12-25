"""Compare one already-frozen observer's estimates with the actual captured scene, without refitting.
This samples no private player data; uses only checkout's recorded throwaway game save replays.
"""
import hashlib,json,math
from pathlib import Path
p=Path(__file__).resolve().parent
lock='027bca4e707750a8da15f418cc9859ff820cecf7fa49fd00cf8f0e150db64f07'
assert hashlib.sha256((p/'silent-reader-decisions.md').read_bytes()).hexdigest()==lock
answers=[(151,425,'hold'),(151,425,'hold'),(197,425,'clear'),(166,451,'avoid'),(43,343,'clear'),(50,341,'clear'),(445,382,'hold'),(445,382,'hold'),(219,432,'clear'),(151,432,'guard'),(445,394,'guard'),(392,416,'avoid')]
runs=[json.loads(fn.read_text()) for fn in p.glob('after-*-events.json')]
cs={c['file']:(c,r) for r in runs for c in r['captures']}
key=json.loads((p/'silent-gray-v2-key.json').read_text());rows=[]
assert len(answers)==len(key)==12
for (ox,oy,answer),item in zip(answers,key):
 c,run=cs[item['source']];pl=c['player'];cam=c['cam'];cv=c['canvas'];x=cv['x']+(pl['x']-cam['left'])*cv['w']/cam['width'];y=cv['y']+(pl['y']-cam['top'])*cv['h']/cam['height'];
 # Physical hitbox is the ground-plane attacker footprint (not the caster's wardrobe).
 z=next((z for z in c['zones'] if z['move'] in ('frontier_night07-edict','bellsentinel-1')),None)
 if not z:expected='clear';inside=False
 elif z['move']=='frontier_night07-edict':
  expected='avoid';inside=((pl['x']-z['x'])/z['radius'])**2+((pl['y']-z['y'])/z['depth'])**2<=1
 else:
  # The selected Bell strike's y span is centered on its author, and these states have the correct x lane.
  inside=abs(pl['y']-z['y'])<=z['depth']
  # Use the raw browser's later real collision, not the footage's filename or an invented gold-window cutoff.
  caught=any(e['type']=='parry' and e.get('moveId')==z['move'] and e.get('targetId')==z['owner'] and
   abs((e['time']-c['time'])-z['delay'])<=1/60+1e-6 for late in run['captures'] for e in late['events'])
  expected='guard' if inside and caught else 'hold'
 rows.append(dict(sample=item['label'],source=item['source'],time=c['time'],readAction=answer,sceneAction=expected,playerInsideFootprint=inside,timeToSelectedHitMs=round(z['delay']*1000,1) if z else None,
       readerFoot=[ox,oy],simFootRenderProjection=[round(x,2),round(y,2)],screenErrorPx=round(math.hypot(x-ox,y-oy),1),simFootAboveGround=pl['z'],visibleCanvasHeight=round(c['visible']['bottom']-c['visible']['top'],1)))
print(json.dumps(dict(independentLocked=lock,unit='full native screenshot pixels, not CSS logical world units', caveat='One informed reviewer. The projection omits the few pixels of the ellipse ground offset/art contour; cannot infer user accuracy or FPS.',samples=rows),indent=2))
