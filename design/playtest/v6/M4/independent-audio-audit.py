#!/usr/bin/env python3
"""Independent analysis of decoded release bytes. No playback, recording, downloads, or volume changes.
Run with python3 (numpy/scipy) and ffmpeg/ffprobe. Inputs are game media, not files from a music service.
--mix can be supplied more than once. Keep the same version of this program for an entire comparison.
"""
import argparse, hashlib, json, math, subprocess
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.spatial.distance import pdist

FS=48000
# ITU-R BS.1770 K-weighting, table coefficients at precisely 48 kHz.
K=[([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]),([1,-2,1],[1,-1.99004745483398,.99007225036621])]
def db(a):return 20*np.log10(max(1e-12,a))
def L(a):return -.691+10*np.log10(np.maximum(a,1e-16))
def rn(a,n=3):return round(float(a),n) if a is not None and math.isfinite(a) else None
def read(p):
    proc=lambda *args:subprocess.check_output(list(args))
    m=json.loads(proc('ffprobe','-v','error','-show_entries','stream=codec_name,sample_rate,channels,channel_layout,bit_rate','-show_entries','format=duration,bit_rate','-of','json',str(p)))
    c=int(m['streams'][0]['channels']);assert c in (1,2),f'expected mono or stereo, not {c} channels in {p}'
    audio=np.frombuffer(proc('ffmpeg','-nostdin','-v','error','-i',str(p),'-map','0:a:0','-ar',str(FS),'-c:a','pcm_f32le','-f','f32le','-'),dtype='<f4').reshape(-1,c)
    assert len(audio) and np.isfinite(audio).all(),p
    return m,audio

def loud(a):
    # Non-overlapping 100 ms bins -> 75% overlap between standard 400ms windows. No 400ms pad on SFX.
    step=FS//10;n=len(a)//step
    if n<4:return None
    x=a
    for b,c in K: x=signal.lfilter(b,c,x,axis=0)
    e=np.square(x[:n*step].reshape(n,step,-1)).mean(axis=1).sum(axis=1)
    blocks=np.convolve(e,np.ones(4)/4,'valid');glob=blocks[L(blocks)>-70];
    if not len(glob):return None
    rel=L(glob.mean())-10; gl=glob[L(glob)>rel];return rn(L(gl.mean())) if len(gl) else None

def peak(a):
    # Independent 4x polyphase causal neighbourhood incl inter-block guards. No concatenated mono mixdown.
    mx=0.;n=len(a);st=FS*2
    for i in range(0,n,st):
        lo=max(0,i-64);hi=min(n,i+st+64);ups=signal.resample_poly(a[lo:hi],4,1,axis=0,window=('kaiser',8.))
        valid=ups[(i-lo)*4:(min(i+st,n)-lo)*4];mx=max(mx,float(np.max(np.abs(valid))))
    return rn(db(mx))

def stats(p,deep=True):
    meta,a=read(p);n,c=a.shape; sec=n/FS; sub=meta['streams'][0];size=p.stat().st_size
    base=dict(file=p.name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),bytes=size,codec=sub['codec_name'],nativeRate=int(sub['sample_rate']),channels=c,decodedFrames=n,seconds=rn(sec,6),effectiveKbps=rn(size*8/sec/1000,2),integratedLUFS=loud(a),samplePeak=rn(db(np.abs(a).max())),truePeak4xdBTP=peak(a))
    mono=a.mean(axis=1);ms=np.square(a).mean(axis=0);rms=np.sqrt(ms.mean());base['rmsDb']=rn(db(rms));base['crestDb']=rn(base['samplePeak']-db(rms));
    if c==2:
        base['lrCorrelation']=rn(np.corrcoef(a[:,0],a[:,1])[0,1]);base['monoPowerDeltaDb']=rn(db(np.sqrt(np.mean(mono**2))/max(rms,1e-10)))
    # Inspect perceptual bands as summed separate-channel power: antiphase is not cancelled.
    N=2048 if len(a)>2048 else min(len(a),512);hop=N//2;window=np.hanning(N).astype('f4');powers=np.zeros((1+(len(a)-N)//hop,N//2+1),dtype='f4')
    for ch in range(c):
        fr=np.lib.stride_tricks.sliding_window_view(a[:,ch],N)[::hop];powers+=np.square(np.abs(np.fft.rfft(fr*window,n=N,axis=-1))).astype('f4')
    fq=np.fft.rfftfreq(N,1/FS);spec=powers.mean(axis=0);norm=max(float(spec.sum()),1e-12);edges=[20,80,250,500,2000,6000,12000,24001];
    bands=[float(spec[(fq>=l)&(fq<h)].sum()/norm) for l,h in zip(edges,edges[1:])];base['bandPercent20to80_80to250_250to500_500to2k_2kto6k_6kto12k_12kto24k']=np.round(np.array(bands)*100,2).tolist();base['energyCentroidHz']=rn((spec*fq).sum()/norm,1)
    # 24 perceptually-spaced bands, each over the actual recording, not its filename.
    edges=np.geomspace(45,16000,25);slices=np.stack([powers[:,(fq>=l)&(fq<h)].sum(axis=1) for l,h in zip(edges,edges[1:])],axis=1); profile=slices.mean(axis=0);profile/=max(profile.sum(),1e-16)
    peaks,_=signal.find_peaks(spec);top=sorted(peaks,key=lambda i:spec[i],reverse=True)[:5];base['fiveWelchPeaksHz']=[int(round(fq[i])) for i in top];
    if deep:
        # Evaluate the actual wrap boundary against normal neighbours. Per-channel difference; no downmix masking.
        dif=np.abs(np.diff(a,axis=0));jump=np.abs(a[0]-a[-1]);q=np.percentile(dif,99.5,axis=0);base['loopEndJumpAbs']=[rn(v,6) for v in jump];base['normalSampleStepP995']=[rn(v,6) for v in q]
        w=960; count=n//w; e=np.sqrt((a[:count*w].reshape(count,w,c)**2).mean(axis=(1,2))); floor=max(10**(-54/20),.007*rms)
        silent=e<floor; lead=next((i for i,v in enumerate(silent) if not v),len(silent));tail=next((i for i,v in enumerate(silent[::-1]) if not v),len(silent));base['wrapQuietMs20msResolution']=[int(lead*w/FS*1000),int(tail*w/FS*1000)];
        base['boundaryStepVsP995']=[rn(v,3) for v in jump/np.maximum(q,1e-6)];base['rms10to90Db']=rn(db(np.percentile(e,90)/max(np.percentile(e,10),1e-9)));base['rmsFirstLast100ms']= [rn(db(np.sqrt(np.mean(z**2)))) for z in (a[:FS//10],a[-FS//10:])];
        # Positive spectral flux in tempo range (descriptive, harmonic ambiguity is expected).
        env=np.mean(np.maximum(np.diff(np.log1p(slices),axis=0),0),axis=1);env=env-np.mean(env);ac=signal.correlate(env,env,method='fft')[len(env)-1:];hopsec=hop/FS;lags=np.arange(max(1,int(60/(190*hopsec))),min(len(ac),int(60/(45*hopsec))+1));k=lags[np.argmax(ac[lags])] if len(lags) else 0;base['dominantPulseBpmHeuristic']=rn(60/(k*hopsec),1) if k else None
    else:
        # Actual short event articulation, independent of recipe tags: effective envelope, nearest transient, tail.
        w=48;count=n//w;e=np.sqrt((a[:count*w].reshape(count,w,c)**2).mean(axis=(1,2)));onset=np.flatnonzero(e>=max(e.max()*.08,1e-5));ip=int(np.argmax(e));en=np.cumsum(e*e);en/=max(en[-1],1e-12); s=int(onset[0]) if len(onset) else 0
        base['onsetAndPeakMs']=[s,ip];base['energy10to90Ms']=[int(np.searchsorted(en,.1)),int(np.searchsorted(en,.9))];base['tailRmsRelativeDbLast20ms']=rn(db(np.sqrt(np.mean(a[-960:]**2))/max(rms,1e-9)))
    return base,profile

def pairs(names,profiles):
    if len(names)<2:return []
    # Hellinger distance between normalized 24-band energy distributions [0,1]; not a listening proof.
    distances=pdist(np.sqrt(np.stack(profiles)),metric='euclidean')/np.sqrt(2);out=[];k=0
    for i in range(len(names)):
      for j in range(i+1,len(names)):
        out.append(dict(pair=[names[i],names[j]],bandHellinger=rn(distances[k],4)));k+=1
    return sorted(out,key=lambda r:r['bandHellinger'])

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=Path.cwd());ap.add_argument('--mix',type=Path,action='append',default=[]);ap.add_argument('--out',type=Path,required=True);ap.add_argument('--only-mix',action='store_true');opts=ap.parse_args();root=opts.root
    groups={} if opts.only_mix else {'bgm':sorted((root/'assets/audio/bgm').glob('bgm-*.ogg')),'foley':sorted((root/'assets/audio/sfx').glob('v6*.ogg'))};groups['mix']=opts.mix
    out={'method':{'frequency':'48 kHz/decoded pcm F32','loudness':'channel-energy-summed BS.1770 K weighting, 400 ms blocks/100 ms hop and absolute+relative gate (mono/stereo only)','truePeak':'4x polyphase Kaiser beta 8, finite FIR with 64-frame overlap; compare independent FFmpeg EBU meter for release sign-off','bands':'sum L/R power, log bands; timbre is not proven by statistics','loop':'per-channel end sample jump vs file-wide p99.5; 20 ms edge silence; a zero jump alone is not a seamless musical cadence'}}
    for group,paths in groups.items():
        statsList=[];profiles=[]
        for p in paths:
            a,b=stats(p,group!='foley');statsList.append(a);profiles.append(b)
        out[group]=statsList
        if group in ('bgm','foley'):
            pp=pairs([a['file'] for a in statsList],profiles);out[group+'PairDistances']=pp if group=='bgm' else pp[:16];out[group+'TotalBytes']=sum(i['bytes'] for i in statsList)
    opts.out.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()
