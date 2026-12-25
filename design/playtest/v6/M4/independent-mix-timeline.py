#!/usr/bin/env python3
"""Match untouched rendered waveforms against the true, cold-saved 60 Hz control route.
Tracks are compared descriptively; the limiter is nonlinear (do not subtract solo stems as if additive).
This script never sends samples to a device. FFmpeg is used only to decode the release file.
"""
import argparse,hashlib,importlib.util,json
from pathlib import Path
import numpy as np
from scipy import signal
pdir=Path(__file__).resolve().parent
mod=importlib.util.spec_from_file_location('raw_meter',pdir/'independent-audio-audit.py');M=importlib.util.module_from_spec(mod);mod.loader.exec_module(M)
fs=M.FS

def pair(d):
    b,p=d.split('=',1);return b,Path(p)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def slice_(x,f,t):return x[int(round(f*fs)):int(round(t*fs))]
def rms(x):return M.rn(M.db((x.astype('f8')**2).mean()**.5))
def levels(x,half):
    block=int(fs*half);nn=len(x)//block
    v=np.sqrt((x[:nn*block].reshape(nn,block,-1)**2).mean(axis=(1,2)));return 20*np.log10(np.maximum(v,1e-12))
def powerbands(x):
    n=2048;hop=n//2;w=np.hanning(n).astype('f4');freq=np.fft.rfftfreq(n,1/fs);res=np.zeros(n//2+1);
    for i in range(x.shape[1]):
        z=np.lib.stride_tricks.sliding_window_view(x[:,i],n)[::hop];res+=np.square(np.abs(np.fft.rfft(z*w,axis=1))).mean(axis=0)
    areas=[[25,90],[90,250],[250,1000],[1000,4000],[4000,10000],[10000,22000]];return [M.rn(100*res[(freq>=lo)&(freq<hi)].sum()/max(1e-12,res.sum()),2) for lo,hi in areas]
def impactContrast(x,ticks):
    # Counterfactual view of level near *isolated* native player impacts. No claim of perceptual detection.
    q=sorted(set(ticks));half=int(.010*fs);rows=[]
    for j,f in enumerate(q):
        if f<12 or f>3588 or (j and f-q[j-1]<12) or (j<len(q)-1 and q[j+1]-f<12):continue
        t=round(f*fs/60);pre=x[t-4800:t-480];post=x[t:t+3840];local=post.reshape(-1,half,2)
        peakdb=20*np.log10(max(1e-12,np.sqrt((local**2).mean(axis=(1,2))).max()));delta=float(peakdb)-rms(pre);rows.append((f,delta))
    return {'criterion':'unique physical player hit separated from previous and next by 0.2 s, independent of amplitude','beforeMs':[-100,-10],'afterMs':[0,80], 'measure':'maximum 10ms stereo RMS after minus 90ms pre-event RMS, in dB: includes music, enemy attacks & other co-occurring native sounds','events':len(rows), 'medianAndIqrDb':[M.rn(v) for v in np.percentile([i[1] for i in rows],[25,50,75])] if rows else [],'above3dB':sum(v>=3 for _,v in rows),'examplesFirstSix':[[f,M.rn(v)] for f,v in rows[:6]]}

def readouts(x,windows):
    assert x.shape==(fs*60,2),f'expected untouched exactly 60 seconds and stereo: {x.shape}'
    mono=x.mean(axis=1);cor=np.corrcoef(x[:,0],x[:,1])[0,1];out={};lvl=levels(x,.1)
    for name,low,high in windows:
        a=slice_(x,low,high);out[name]={'fromToSec':[low,high],'rmsDBFS':rms(a),'shortIntegratedLUFS':M.loud(a),'truePeak4xDBTP':M.peak(a),'bandPowerPercent':powerbands(a)}
    return {'lrCorrelation':M.rn(cor),'stereoToMonoPowerDeltaDb':M.rn(rms(mono)-rms(x)), '100msRMSdbFSPercentiles05_50_95':np.round(np.percentile(lvl,[5,50,95]),2).tolist(), 'silent100msAtMinus70':int(np.sum(lvl< -70)),'windows':out}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--raw',action='append',required=True,type=pair,help='label=raw.wav/flac');ap.add_argument('--baseline',type=Path,default=pdir/'baseline-combat.json');ap.add_argument('--candidate',type=Path,default=pdir/'candidate-combat.json');ap.add_argument('--out',type=Path,required=True);o=ap.parse_args()
    r=json.loads(o.baseline.read_text());q=json.loads(o.candidate.read_text());assert len(q['sections'])==1 and r['sections'][0]['frames']==q['sections'][0]['frames'], 'M4 sound-only delta requires unchanged gameplay timesteps';s=q['sections'][0];frames=s['frames'];assert len(frames)==3600 and all(row['f']==i for i,row in enumerate(frames));
    ledger=[(i,e) for i,fr in enumerate(frames) for e in fr['events']];shifts=[i for i,e in ledger if e['type']=='phase' and e.get('kind')=='boss-transition'];pulses=[i for i,e in ledger if e['type']=='sound' and e.get('kind')=='oath-phase-impact'];hits=[i for i,e in ledger if e['type']=='hit' and e.get('actorId')=='player'];assert len(shifts)==len(pulses)==1 and 0<shifts[0]<pulses[0]<3600
    t=pulses[0]/60; counts=np.bincount(np.array(hits)//30,minlength=120);dens=int(np.argmax(counts));windows=[('actualPlayAll',0,60),('priorToPhaseEntry',max(0,shifts[0]/60-1),shifts[0]/60),('aroundRoar',t-.10,t+.50),('immediatelyAfterScoreReturn',shifts[0]/60+1.5,shifts[0]/60+3.5),('densestHalfSecond',dens*.5,dens*.5+.5),('finalSecond',59,60)];windows=[(n,round(a,6),round(b,6)) for n,a,b in windows]
    out={'method':'raw PCM decoded 48kHz; independent K-weighting (self-tested against EBU R128), 4× intersample peak; equal-duration mono downmix power is diagnostic, not a loudspeaker test; separate nonlinear renders not summed or subtracted','bandBoundsHz':[25,90,250,1000,4000,10000,22000], 'route':{'ticks':len(frames),'sameGameplayFrameByFrame':True,'samePhysicalKeyEdges':r['sections'][0]['keys']==s['keys'],'coldSaveSHA256':s['meta']['sourceSHA'],'phaseAtFrame':shifts[0],'oneShotAtFrame':pulses[0],'peakCombo':max(fr['combo'] for fr in frames),'playerHits':len(hits),'densestHalfSecond':{'second':.5*dens,'hits':int(counts[dens])},'baselineReplaySHA':sha(o.baseline),'candidateReplaySHA':sha(o.candidate)},'audio':{}}
    for name,p in o.raw:
       meta,x=M.read(p);out['audio'][name]={'file':p.name,'sha256':sha(p),'codec':meta['streams'][0]['codec_name'],'sourceRate':meta['streams'][0]['sample_rate'],**readouts(x,windows),'isolatedPlayerHitContrast':impactContrast(x,hits)}
    o.out.write_text(json.dumps(out,indent=2)+'\n')
    for k,v in out['audio'].items():print(k,v['windows']['actualPlayAll']['shortIntegratedLUFS'],v['windows']['actualPlayAll']['truePeak4xDBTP'],v['stereoToMonoPowerDeltaDb'],v['silent100msAtMinus70'])
if __name__=='__main__':main()
