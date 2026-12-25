#!/usr/bin/env python3
"""Compare isolated bus re-renders around the *actual* sample starts; never subtract solo stems from the nonlinear final mix.
Only compare same route, physical input, native effect file/rate/time. Ratios are measurable, not hearing thresholds.
"""
import argparse,json
from pathlib import Path
import numpy as np
from scipy.io import wavfile

P=Path(__file__).resolve().parent
BANDS={'danger-chime':(500,2000,160),'shield-bash':(50,250,100),'boss-bell':(80,500,280),'parry-ring':(600,2200,180)}
def metric(x,start,n,mask):
    f=x[start:start+n];frames=np.lib.stride_tricks.sliding_window_view(f,1024,axis=0)[::256];s=np.fft.rfft(frames*np.hanning(1024)[None,None,:],axis=-1);return np.square(np.abs(s[...,mask])).sum(axis=(1,2)).mean()
def db_ratio(a,b):return round(float(10*np.log10(max(a,1e-15)/max(b,1e-15))),3)
def summary(rows,k):
    a=[r[k] for r in rows];return {'min':min(a),'q25':round(float(np.percentile(a,25)),3),'median':round(float(np.median(a)),3),'q75':round(float(np.percentile(a,75)),3),'max':max(a),'greaterThanZeroDb':sum(x>0 for x in a)}
def main():
    a=argparse.ArgumentParser();a.add_argument('directory',type=Path);o=a.parse_args();d=o.directory
    logs={k:json.loads((d/f'candidate-{k}.json').read_text()) for k in ('mix','music','sfx')}
    assert [a[:4] for a in logs['mix']['starts'] if '/sfx/' in a[2]]==[a[:4] for a in logs['sfx']['starts'] if '/sfx/' in a[2]]
    assert not any('/sfx/' in a[2] for a in logs['music']['starts']);assert not any('/bgm/' in a[2] for a in logs['sfx']['starts'])
    pcm={k:wavfile.read(d/f'candidate-{k}.wav',mmap=True)[1] for k in logs};assert all(x.shape==(2880000,2) for x in pcm.values()); hz=np.fft.rfftfreq(1024,1/48000)
    assets={r['file']:r for r in json.loads((P/'independent-media.json').read_text())['foley']}
    data={'measurement':'1024-sample Hann / 256-hop stereo power, native 48kHz; a priori broad material bands, and upper three independently measured master peaks adjusted by actual pitch, +/- max(46.875 Hz, 6%). Matched registered starts on same physical route. Unlike acoustic tests, solo re-render music is not ducked and each bus is independently master-compressed. SFX contains all coincident game sounds; ratios are neither SNR of each individual sound nor perceptual thresholds. Final vs music-only power is not a stem decomposition.', 'groups':{}}
    for key,(lo,hi,ms) in BANDS.items():
        rows=[]
        for f,t,fn,rate,*_ in logs['mix']['starts']:
            if f'/v6-{key}-' not in fn:continue
            choose=(hz>=lo)&(hz<=hi);original=assets[fn.split('/')[-1]];peaks=[p*rate for p in original['fiveWelchPeaksHz'][:3]];near=np.logical_or.reduce([abs(hz-p)<=max(46.875,p*.06) for p in peaks]);start=int(round(t*48000));n=ms*48
            for masks,band in (('material',choose),('signature',near)):
                v={k:metric(x,start,n,band) for k,x in pcm.items()};r=[db_ratio(v['sfx'],v['music']),db_ratio(v['mix'],v['music'])]
                if masks=='material':rec={'frame':f,'file':fn.split('/')[-1],'rate':rate,'bands':r[0],'finalBands':r[1]}
                else:rec|={'signature':r[0],'finalSignature':r[1]};rows.append(rec)
        assert rows;data['groups'][key]={'bandHz':[lo,hi],'windowMs':ms,'n':len(rows),'sfxOverMusicDb':summary(rows,'bands'),'signatureDb':summary(rows,'signature'),'finalOverMusicAtSignatureDb':summary(rows,'finalSignature'),'events':rows}
    (d/'independent-mask-probe.json').write_text(json.dumps(data,indent=2)+'\n')
    print([(k,s['n'],(s['sfxOverMusicDb']['median'],s['signatureDb']['median'],s['signatureDb']['greaterThanZeroDb'],s['finalOverMusicAtSignatureDb']['median'])) for k,s in data['groups'].items()])
if __name__=='__main__':main()
