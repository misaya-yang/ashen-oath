"""Measurement and 1:1 crops from the focused immutable browser receipts.
Pair by measured action state, never by a similar looking movie frame.
Do not interpret differences between the global effects settings as pure damage-smear pixels.
"""
import io, json, hashlib, math, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops, ImageStat
R=Path(__file__).resolve().parent
if len(sys.argv)!=2 or not (R/sys.argv[1]).is_dir() or not sys.argv[1].startswith('focus-'):raise SystemExit('usage: python3 focus-analysis.py focus-<twelve digits>')
D=R/sys.argv[1];load=lambda p:json.loads((D/p).read_text())
def get_im(d):
    b=(D/d['file']).read_bytes()
    assert hashlib.sha256(b).hexdigest()==d['sha256'];im=Image.open(io.BytesIO(b)).convert('RGB');assert im.size==(1280,720);return im
def actual(d):return d['meta']['actual']
def sxy(s,p):
    v=s['camera'];x,y,w,h=s['canvas'];return (x+(p[0]-v['x'])/v['w']*w,y+(p[1]-v['y'])/v['h']*h)
def dist(a,b):
    n=lambda p,k:math.dist((p[k]['feet'][:2]),(b[k]['feet'][:2]))
    x=a['player'];y=b['player'];va=a['camera'];vb=b['camera']
    a1,a2=a['a'] or {},b['a'] or {};ce=abs((a1.get('elapsed') or 0)-(a2.get('elapsed') or 0));t=abs(a['t']-b['t']);d=n(a,'player')
    cam=math.dist(sxy(a,x['feet']),sxy(b,x['feet']))
    same_move=a1.get('id')==a2.get('id') and a1.get('phase')==a2.get('phase');same_cell=(x['source'] or {}).get('frame')==(y['source'] or {}).get('frame');z=abs(x['feet'][2]-y['feet'][2])
    return {'t':t,'actionAge':ce,'xy':d,'z':z,'cameraPixels':cam,'sameMove':same_move,'sameCell':same_cell,'exactTickAndRay':(t<.0001 and ce<.0001 and d<=1 and cam<=1 and same_move and same_cell and z<.0001),'withinOneTick':(t<=.017 and ce<=.018 and d<=2.6 and cam<=2.6 and same_move and same_cell and z<.5),'score':(0 if same_move else 8)+(0 if same_cell else 2)+t*60+ce*40+d/5+z/5+cam/5}
def fig(samples,kind):
    # project the actual previous/current hand and tip, including toward which side the character faces
    pts=[]
    for step in samples:
        a=actual(step);go=a['foe'] if kind=='hit' and a['foe'] else a['player'];keys=['head','hand','tip']
        if kind=='dodge':keys=['head','hand']
        for k in keys:
            p=go.get(k);pts.append(sxy(a,(p['x'],p['y']))) if p else None
        p=go.get('feet');pts.append(sxy(a,p)) if p else None
    if not pts:raise Exception('cannot compute crop')
    x=(min(a[0]for a in pts)+max(a[0]for a in pts))/2;y=(min(a[1]for a in pts)+max(a[1]for a in pts))/2
    if kind=='dodge':x-=27
    return (min(max(round(x)-176,0),928),min(max(round(y)-121,0),478))
profiles=['off','default','full'];cases={a:{s:load(f'effects-{a}-{s}.json') for s in profiles} for a in ['blade','dash']}
chosen=[('dash','dodge-4','dodge'),('dash','hit-1','hit'),('blade','ground_4-4','steel'),('blade','ground_6-2','steel'),('blade','sword_heavy-2','steel')]
rows=[];fallback=[]
for char,mark,kind in chosen:
    refdoc=cases[char]['full'];select=next((d for d in refdoc['image'] if d['file'].endswith('-'+mark+'.png')),None)
    if not select:fallback.append((char,mark));continue
    pref=mark.rsplit('-',1)[0]; a=actual(select);cand={}
    for pr in profiles:
        all=cases[char][pr]['image'];cand[pr]=select if pr=='full' else min((x for x in all if ('-'+pref+'-') in x['file']),key=lambda x:dist(a,actual(x))['score'],default=None)
    if any(v is None for v in cand.values()):fallback.append((char,mark));continue
    rect=fig(list(cand.values()),kind);box=(*rect,rect[0]+352,rect[1]+242);images={k:get_im(x).crop(box) for k,x in cand.items()}
    comparisons={}
    for pr in ['off','default']:
        di=dist(a,actual(cand[pr]));c=ImageChops.difference(images['full'],images[pr]);mean=ImageStat.Stat(c).mean
        comparisons[pr]={'match':di,'meanRGBAbsDifferenceInCrop':mean,'changedMaxChannelAtLeast24':sum(1 for px in c.getdata() if max(px)>=24),'nonzeroPixels':sum(1 for px in c.getdata() if max(px)>0)}
    rows.append((images,{'actor':char,'preRegisteredFullFrame':mark,'chosenFiles':{k:v['file'] for k,v in cand.items()},'tByOption':{k:actual(v)['t'] for k,v in cand.items()},'room':refdoc['fixture'],'oneCropForAllThree':box,'pixelDifference':comparisons}))
canvas=Image.new('RGB',(1068,51+len(rows)*280),(15,18,26));g=ImageDraw.Draw(canvas)
g.text((6,10),'ASHEN OATH / LOCAL PRODUCT | 1:1 ORIGINAL PIXELS  |  OFF - SHIPPED - FULL',fill=(240,239,229))
g.text((6,27),'Settings also toggle nearby VFX. Sample state, pairing quality and source hashes are separately recorded.',fill=(198,203,212))
for i,(ims,meta) in enumerate(rows):
    for j,k in enumerate(profiles):
        x=356*j;y=51+280*i;canvas.paste(ims[k],(x,y))
        g.text((x+4,y+247),f"{k}: {meta['preRegisteredFullFrame']}  |  t={meta['tByOption'][k]:.4f}",fill=(237,229,215))
        mr=meta['pixelDifference'][k]['match'] if k!='full' else None
        note='comparison reference' if not mr else ('exact sim, pose and camera' if mr['exactTickAndRay'] else ('within one tick and 2.6px' if mr['withinOneTick'] else 'visually adjacent, not registered'))
        g.text((x+4,y+262),note,fill=(174,188,203))
canvas.save(D/'effects-reading-sheet.png',optimize=True)
(D/'effects-comparison.json').write_text(json.dumps({'settings':{k:v['settings'] for k,v in cases['blade'].items()},'method':'Actual selected full-setting anchor; closest available comparison of same move by time, action progress, body and camera. The photos are only called registered when exactTickAndRay passes. Pixel changes from all global effects are not an isolated effect size. Native 1:1 identical crop, no interpolation or altered colors. All raw per-frame source SHAs in separate case files.','rows':[m for _,m in rows],'missing':fallback},indent=2)+'\n')
print(f'{len(rows)} real three-way series; {len(fallback)} missing. See registration flags individually.')
