"""QA exclusion contract: keep the first sim frame, but never interpret a scaffold awaiting paint as a safe room.
Screen ROI is always inside the sidecar's *currently visible* canvas; same per-region constants apply before/after, desktop/mobile.
No adjustment to each image. Require texture *and* a real player state; no appearance-based 'aesthetic' filtering.
"""
from pathlib import Path
from PIL import Image
import numpy as np,json,hashlib
h=Path(__file__).resolve().parent
def evaluate(im,f):
 a=np.asarray(im.convert('RGB'),dtype=np.float32)
 b=f['visible']; l,r,t,d=b['left'],b['right'],b['top'],b['bottom']
 roi=(int(l+(r-l)*.12),int(t+(d-t)*.42),int(l+(r-l)*.88),int(t+(d-t)*.78))
 x,y,rr,dd=roi;p=a[y:dd,x:rr];Y=np.dot(p,[.2126,.7152,.0722]);dx=np.abs(np.diff(Y,axis=1))
 sd=float(np.std(Y));edge=float(np.mean(dx>=3));occupied=int(len(f['actors']));screenwidth=r-l
 ready=sd>=8 and edge>=.055 and occupied>0 and screenwidth>=im.width*.94
 return {'roi':roi,'stdY':round(sd,3),'edgeFraction':round(edge,4),'visiblePixelsAcross':round(screenwidth,2),'screenWidth':im.width,'livingActors':occupied,'painted':bool(ready)}
if __name__=='__main__':
 result={}
 for name in sorted(h.glob('*-events.json')):
  for f in json.loads(name.read_text())['captures']:
   fn=f['file']
   if fn.endswith(('-establish.png','-opening-visible.png')):
    im=Image.open(h/fn);r=evaluate(im,f);r.update({'source':fn,'time':f['time'],'pendingZones':len(f['zones']),'sha256':hashlib.sha256((h/fn).read_bytes()).hexdigest()});result[fn]=r
 (h/'control-frames.json').write_text(json.dumps({'rules':'The same criteria were written before looking at any replacement controls. Non-HUD central band in geometric visible world; SD Yprime >=8, fraction of horizontal steps >=3 at least .055, live actor and canvas >=94% of viewport width. Independent eye check requires floor and figures. Initial raw frames are retained even when rejected. This checks paint availability rather than artistic quality.','frames':result},indent=2)+'\n')
 print([(f,v['painted'],v['stdY'],v['edgeFraction']) for f,v in result.items()])
