"""Measure encoded performances, not source arrays; outputs a reproducible per-take audit (no sound device).
pip authoring libs: numpy/scipy. Decoder: FFmpeg. Grunt/hiss buffers are original stylized synthesis, not people."""
import hashlib,json,subprocess
from pathlib import Path
import numpy as np
from scipy import signal
from bake_combat_foley import DURATION,ROOT,DIR,SR,perform
REPORT=ROOT/'design/playtest/v6/M4'
def db(v):return 20*np.log10(max(v,1e-9))
def label(g):return 'original synthetic nonverbal' if g.startswith('hero-') else 'CC0 takes + original sound design'
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
 records=[]
 for group in DURATION:
  for i in range(3):
   recipe=perform(group,i);p=DIR/f'v6-{group}-{i+1}.ogg'
   m=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,sample_rate,channels','-of','json',str(p)]))['streams'][0]
   y=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-v','error','-i',str(p),'-ac','1','-ar',str(SR),'-f','f32le','-']),dtype='<f4').astype('float64')
   peak=np.abs(y).max();rms=np.sqrt(np.mean(y*y));lp=np.maximum(np.convolve(y*y,np.ones(96)/96,mode='same'),0)**.5
   t=np.flatnonzero(lp>.1*lp.max())[0]/(SR/1000)
   frequencies,px=signal.welch(y,SR,nperseg=1024)
   bands=[np.sum(px[(frequencies>=l)&(frequencies<r)])/px.sum() for l,r in [(35,250),(250,2000),(2000,8500),(8500,24000)]]
   maxp=np.max(np.abs(signal.resample_poly(y,4,1,window=('kaiser',10.3))))
   records.append(dict(group=group,take=i+1,file=p.name,encodedBytes=p.stat().st_size,sha256=digest(p),method=label(group),sourceFiles=sorted(recipe.sources),
    durationMS=round(1000*len(y)/SR,1),attack10pctMS=round(float(t),2),transientCrestDB=round(float(db(peak/rms)),2),
    peak4xDBTP=round(float(db(maxp)),2),rmsDBFS=round(float(db(rms)),2),centroidHz=round(float(np.sum(frequencies*px)/px.sum())),
    bandEnergyPercent=[round(float(100*v),2) for v in bands],**m))
 assert len(records)==45 and len(set(r['sha256'] for r in records))==45
 assert all(r['codec_name']=='opus' and r['channels']==1 and r['sample_rate']=='48000' for r in records)
 assert max(r['peak4xDBTP'] for r in records)<-1.0
 # 45 encoded bytes are irreducible variants; do not count old clips three times.
 REPORT.mkdir(parents=True,exist_ok=True)
 out=dict(assets=len(records),bytes=sum(r['encodedBytes'] for r in records),
  method='Decoded with FFmpeg at 48 kHz mono, final encoded Ogg. 2 ms moving RMS relative to per-clip maximum for onset, 4x FIR oversampled dBTP estimate, whole-event crest/RMS, 1024-point Hann Welch power for centroid and bands. Not integrated mix LUFS and not a hardware listening claim.',
  bandsHz=[[35,250],[250,2000],[2000,8500],[8500,24000]],baseSources={n:digest(DIR/n) for n in sorted(set(x for r in records for x in r['sourceFiles']))},clips=records)
 (REPORT/'combat-foley-assets.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
 for g in DURATION:
  A=[r for r in records if r['group']==g];fmt=lambda k:round(float(np.median([s[k] for s in A])),2)
  print(f'{g:15} {fmt("durationMS"):6.0f} ms  attack {fmt("attack10pctMS"):5.1f} ms  crest {fmt("transientCrestDB"):5.1f} dB  centroid {fmt("centroidHz"):6.0f} Hz')
 print('Encoded total',out['bytes'],'max dBTP',max(r['peak4xDBTP'] for r in records))
if __name__=='__main__':main()
