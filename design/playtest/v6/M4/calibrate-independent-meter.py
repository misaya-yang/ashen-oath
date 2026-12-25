#!/usr/bin/env python3
"""Self-test the reviewer's offline meter. Neither the programme WAV nor its gain is changed.
Three generated transfer checks (not game evidence); all media consumed through pipes, never a sound device.
"""
import importlib.util,json,math,subprocess
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('independent_meter',root/'independent-audio-audit.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
fs=module.FS;t=np.arange(fs*12)/fs

def reference(a):
    x=subprocess.run(['ffmpeg','-hide_banner','-nostdin','-v','info','-f','f32le','-ar',str(fs),'-ac',str(a.shape[1]),'-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],input=a.astype('<f4').tobytes(),capture_output=True,check=True)
    import re
    s=x.stderr.decode().split('Summary:')[-1];return float(re.search(r'I:\s*([\d.-]+) LUFS',s).group(1)),float(re.search(r'Peak:\s*([\d.-]+) dBFS',s).group(1))

def samples():
    x=.1*np.sin(2*np.pi*1000*t);yield '1k_identical_stereo_minus20_sample',np.stack([x,x],axis=1)
    l=.075*np.sin(2*np.pi*430*t);r=.032*np.sin(2*np.pi*3300*t+.1);mask=np.where(t<2,0,np.where(t<6,1,np.where(t<8,.0005,.55)));yield 'gated_stereo_unequal_spectrum',np.stack([l*mask,r*mask],axis=1)
    # At Fs/4+phase, original samples miss the crest. Smooth first and last 100ms to avoid a pathological resampler startup.
    y=.85*np.sin(2*np.pi*12000*t+np.pi/4)*np.minimum(1,10*t)*np.minimum(1,10*(t[-1]-t));yield 'intersample_Fs_over_4',np.stack([y,-y],axis=1)

j=[]
for k,a in samples():
    referenceI,referenceTP=reference(a);i=module.loud(a);tp=module.peak(a);sample=module.rn(module.db(np.max(abs(a))));
    assert abs(i-referenceI)<=.12,(k,i,referenceI);assert abs(tp-referenceTP)<=.15,(k,tp,referenceTP)
    if k=='intersample_Fs_over_4':assert tp-sample>=2.8,(sample,tp)
    j.append(dict(fixture=k,seconds=len(a)/fs,sourceSampleDbFS=sample,independentIntegratedLUFS=i,referenceEbuLUFS=referenceI,independentTruePeakDBTP=tp,referenceEbuTruePeak=referenceTP))
output=root/'gates'/'independent-meter-calibration.json';output.parent.mkdir(exist_ok=True);output.write_text(json.dumps(dict(test='synthetic calibration, NOT gameplay and NOT human listening',records=j),indent=2)+'\n');print(json.dumps(j))
