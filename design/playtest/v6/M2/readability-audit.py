"""Independent, repeatable image measurements for PRD FR-M2.1, plus grayscale copies
for a no-sound FR-M2.3 visual read. Works on raw browser captures, never composites
a synthetic actor/attack. Three narrow sky strips, one wide sky aperture and three floor strips were chosen
before the M2 candidate, from the M1 desktop composition; use the paired scene's
camera/subject sidecar as a second check before drawing conclusions.

python3 readability-audit.py pair M1.jpg M2.jpg > pair-metrics.json
python3 readability-audit.py gray M2.jpg M2-gray.png
"""
import argparse, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

# All fractional coordinates lie inside the world viewport (not the title or battle HUD).
REGIONS = {
    'far-left': (0.115, 0.186, 0.236, 0.281),
    'far-center': (0.40, 0.126, 0.630, 0.239),
    'far-right': (0.735, 0.216, 0.867, 0.306),
    # Fixed wide region for a dark backdrop whose narrow strips may contain <32
    # baseline bright pixels. Never choose a lamp by viewing the candidate.
    # Reject this ROI after a manual camera/HUD/non-background overlap check.
    'far-wide': (0.26, 0.108, 0.70, 0.324),
    'floor-left': (0.055, 0.737, 0.148, 0.817),
    'floor-center': (0.440, 0.759, 0.565, 0.827),
    'floor-right': (0.760, 0.752, 0.884, 0.817),
}
def raw_image(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float32)
def yprime(arr):
    return .2126*arr[:,:,0]+.7152*arr[:,:,1]+.0722*arr[:,:,2]
def correlate(a, b, stride=1):
    ar=a[::stride,::stride].ravel(); br=b[::stride,::stride].ravel()
    ar=ar-ar.mean();br=br-br.mean()
    den=float(np.linalg.norm(ar)*np.linalg.norm(br))
    return float(np.dot(ar, br)/den) if den else -1.
def metrics(roi):
    # High frequency is *absolute* mean residual; also scale to brightness to
    # reveal a purported blur that only darkened all pixels by the same factor.
    gray = Image.fromarray(np.uint8(np.clip(np.rint(roi),0,255)))
    blur = np.asarray(gray.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32)
    sub = roi[3:-3,3:-3]; hp=float(np.mean(np.abs(sub-blur[3:-3,3:-3])))
    percent=np.percentile(roi, [5, 50, 95, 99, 99.5])
    return {k:round(float(v),3) for k,v in zip(('p05','p50','p95','p99','p99.5','max','p95-p05','mean_abs_highpass','relative_highpass'),
      [*percent,roi.max(),percent[2]-percent[0],hp,hp/max(1.,roi.mean())])}
def pair(a,b):
    a=yprime(a); b=yprime(b)
    if a.shape!=b.shape: raise ValueError('Do not compare different viewport sizes')
    h,w=a.shape
    if w/h<1.3: raise ValueError('Registered world ROI layout applies only to desktop captures; review portrait at its native scale')
    result={}
    for key,box in REGIONS.items():
        x0,y0,x1,y1=[int(z*n) for z,n in zip(box,(w,h,w,h))]
        before=a[y0:y1,x0:x1]
        # Translation-only matching of same physical texture patch. Never align
        # on brightness outcome. Refuse low-correlation/higher-zoom pairs instead
        # of registering arbitrary-looking backgrounds.
        lim=min(32,x0,y0,w-x1,h-y1)
        def get(dx,dy): return b[y0+dy:y1+dy,x0+dx:x1+dx]
        def best(ts,stride): return max(((correlate(before,get(dx,dy),stride),-(dx*dx+dy*dy),dx,dy)for dx,dy in ts))
        coarse=range(-lim,lim+1,4)
        _,_,xx,yy=best(((x,y) for x in coarse for y in coarse),4)
        ix=range(max(-lim,xx-3),min(lim,xx+3)+1); iy=range(max(-lim,yy-3),min(lim,yy+3)+1)
        _,_,dx,dy=best(((x,y) for x in ix for y in iy),2)
        aligned=get(dx,dy);r=correlate(before,aligned);m1=metrics(before);m2=metrics(aligned)
        result[key]={'box': [x0,y0,x1,y1],'translation':[dx,dy],'r':round(r,4),
           'comparable':bool(r>=.84 and max(abs(dx),abs(dy))<lim and before.std()>=3),
           'before':m1,'after':m2,'p99_drop_pct':round(100*(1-m2['p99']/max(1,m1['p99'])),2),
           'relative_hf_change_pct':round(100*(m2['relative_highpass']/max(.001,m1['relative_highpass'])-1),2)}
        # In a genuinely dark frame P99 can still be only gray 40. The design's
        # peak-reduction target applies to bright paint; do not reinterpret the
        # sky's relative change as the change in bright highlights. Select high
        # pixels on the baseline only, then compare the identical registered pixels.
        bright=before>=140;count=int(bright.sum());enough=count>=32
        result[key]['matched_highlight_px']={'baseline_Yprime_min':140,'minimum_samples':32,'samples':count,
           'median_drop_pct':round(float(np.median(100*(1-aligned[bright]/before[bright]))),2)
               if enough and result[key]['comparable'] else None}

    return result
def main():
    par=argparse.ArgumentParser();subs=par.add_subparsers(dest='action',required=True)
    p=subs.add_parser('pair');p.add_argument('before',type=Path);p.add_argument('after',type=Path)
    g=subs.add_parser('gray');g.add_argument('source',type=Path);g.add_argument('target',type=Path)
    args=par.parse_args()
    if args.action=='pair':
        out=pair(raw_image(args.before),raw_image(args.after))
        print(json.dumps({'before':args.before.name,'after':args.after.name,'range':'Yprime Rec.709 encoded RGB 0..255, not linear luminance',
                          'regions':out},ensure_ascii=False,indent=2))
    else:
        arr=np.uint8(np.clip(np.rint(yprime(raw_image(args.source))),0,255));Image.fromarray(arr).save(args.target)
if __name__=='__main__': main()
