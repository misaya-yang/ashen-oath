#!/usr/bin/env python3
"""Read the captured float WAV master, never open an output device and never normalize it.
The visualization reports Hann-window density (dBFS/Hz, not playback loudness); delivery meters are FFmpeg input meters.
"""
import hashlib, json, math, re, shutil, subprocess, warnings
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
from PIL import Image,ImageDraw,ImageFont
D=Path(__file__).resolve().parent
P=D/'premix-48bb6618eadc';R=D/'release-783fea577081';BANDS=[20,80,250,1000,4000,12000,24001]; FF=shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
SHA=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def sharp(x,n=3):return round(float(x),n)
def load(p): sr,x=wavfile.read(p,mmap=True);assert sr==48000 and x.shape[1]==2 and x.dtype==np.float32;return sr,x
def dec(k):return float(re.search(r'-?[\d.]+',k).group())
def meter(p,filter):return subprocess.run([FF,'-nostats','-hide_banner','-y','-i',str(p),'-af',filter,'-f','null','-'],capture_output=True,text=True,check=True).stderr

def spec(x,fs):
    fft=4096;w=signal.windows.hann(fft,sym=False).astype('f4'); n=960; timeline=np.linspace(fft//2,len(x)-fft//2-1,n).astype('i8'); buf=[]
    for t in timeline:
        a=x[t-fft//2:t+fft//2]; z=np.fft.rfft(a*w[:,None],axis=0);v=(np.abs(z)**2).sum(axis=1)/(fs*np.square(w).sum());v[1:-1]*=2;buf.append(v/2.)
    columns=np.array(buf).T; return np.fft.rfftfreq(fft,1/fs),timeline/fs,columns

def analyse(p):
    sr,x=load(p);raw=meter(p,'loudnorm=print_format=json');j=json.loads(re.search(r'\{\s*"input_i".*?\}',raw,re.S)[0]);direct=meter(p,'ebur128=peak=true').split('Summary:')[-1];LU=float(re.search(r'\bI:\s+(-?[\d.]+)',direct)[1]);TP=float(re.search(r'\bPeak:\s+(-?[\d.]+)',direct)[1]);dB=lambda v:float(20*np.log10(np.maximum(1e-12,v)));a=np.asarray(x);rms=float(np.sqrt(np.mean(a*a,dtype='f8'))); samplePeak=float(np.max(np.abs(a)));f,t,columns=spec(a,sr);v=columns.mean(axis=1);sz=np.stack([np.mean(s*s,axis=0,dtype='f8') for s in a.reshape(-1,sr,2)]);info={'file':str(p.relative_to(D)),'sha256':SHA(p),'rawFloatWav':True,'seconds':len(x)/sr,'sampleRate':sr,'samplesPerChannel':len(x),'channels':2,'ffmpeg_ebur128_native48k':{'integratedLUFS':LU,'truePeakDBTP':TP},'ffmpeg_loudnorm_input_192k_meter':{'integratedLUFS':float(j['input_i']),'truePeakDBTP':float(j['input_tp']),'loudnessRangeLU':float(j['input_lra']),'gatedThresholdLUFS':float(j['input_thresh'])},'samplePeakDBFS':sharp(dB(samplePeak)),'rmsDBFS':sharp(dB(rms)),'crestDB':sharp(dB(samplePeak/rms)),'bandEnergyPct':{f'{lo}–{hi}Hz':sharp(v[(f>=lo)&(f<hi)].sum()*100/v.sum()) for lo,hi in zip(BANDS,BANDS[1:])},'stereoRmsDBFSBySecond':[np.round(10*np.log10(np.maximum(z,1e-18)),1).tolist() for z in sz]}
    info['strongestBinInEachBand']={}
    for lo,hi in zip(BANDS,BANDS[1:]):
        permitted=np.where((f>=lo)&(f<hi))[0];k=permitted[np.argmax(v[permitted])];info['strongestBinInEachBand'][f'{lo}–{hi}Hz']={'hz':sharp(f[k],2),'meanPsdDBFSPerHz':sharp(10*np.log10(v[k]),2)}
    return info,f,t,columns

def font(sz):
    try:return ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',sz)
    except OSError:return ImageFont.load_default()
def colour(data):
    palette=np.array([[6,12,24],[17,31,59],[36,48,104],[45,79,140],[40,147,159],[116,204,139],[241,217,108],[255,246,203]])
    v=np.clip((data+110)/86,0,1)*(len(palette)-1); a=np.floor(v).astype(int); b=np.minimum(a+1,len(palette)-1);return np.uint8(np.round(palette[a]*(1-(v-a))[...,None]+palette[b]*(v-a)[...,None]))

def figure(path,baseline,final):
    W,H=1250,700;im=Image.new('RGB',(W,H),'#101923');dr=ImageDraw.Draw(im);x0,x1=83,W-34;y0=93;hh=188
    dr.text((x0,16),'A 60-second boss fight | same 3,600 combat frames',font=font(29),fill='#f3efe6');dr.text((x0,53),'Unnormalized captured stereo — 48 kHz. Colour: mean-channel Hann PSD (dBFS/Hz); logarithmic vertical axis.',font=font(15),fill='#a2bdcd')
    for row,(label,data) in enumerate([('M3',baseline),('M4',final)]):
        info,f,t,cols=data;y=y0+row*242; hh=180;db=10*np.log10(np.maximum(cols,1e-14));requested=np.geomspace(20000,30,hh);z=np.stack([np.interp(requested,f,db[:,i]) for i in range(db.shape[1])],axis=1);tile=Image.fromarray(colour(z)).resize((x1-x0,hh),Image.Resampling.BILINEAR);im.paste(tile,(x0,y+22));dr.text((x0,y-1),f"{label}  {info['ffmpeg_ebur128_native48k']['integratedLUFS']:.1f} LUFS / {info['ffmpeg_ebur128_native48k']['truePeakDBTP']:.1f} dBTP",font=font(16),fill='#f3efe6')
        for v,l in [(20000,'20k'),(4000,'4k'),(1000,'1k'),(250,'250'),(60,'60')]:
            at=y+22+int(hh*np.log(20000/v)/np.log(20000/30));dr.text((x0-43,at-7),l,font=font(12),fill='#c0ccd4')
        for t0,c in [(18.616667,'#e6ad6a'),(18.966667,'#f7e59e'),(19.801917,'#91dcf5')]:
            pos=int(x0+t0/60*(x1-x0));dr.line((pos,y+23,pos,y+hh+21),fill=c,width=1)
        for sec in range(0,61,5):
            pos=int(x0+sec/60*(x1-x0));dr.line((pos,y+hh+22,pos,y+hh+26),fill='#a5c2cb');dr.text((pos-6,y+hh+28),str(sec),font=font(12),fill='#adbfc9')
    dr.text((x0,600),'Event markers: 18.617 s phase begins   /   18.967 s oath bell + music duck   /   19.802 s first synchronized drum.',font=font(17),fill='#f3efe6');dr.text((x0,636),'Loudness/true peak: FFmpeg EBU R128. The brighter low-mid bed does not demonstrate audibility on headphones or speakers.',font=font(14),fill='#a2bdcd');
    for q in range(200):dr.line((W-245+q,671,W-245+q,678),fill=tuple(colour(np.array(-110+q/199*86)).tolist()));
    dr.text((W-263,682),'-110',font=font(10),fill='#c0ccd4');dr.text((W-61,682),'-24',font=font(10),fill='#c0ccd4');im.save(path)

def contact_sheet():
    W,H=1356,345;im=Image.new('RGB',(W,H),'#101923');dr=ImageDraw.Draw(im);dr.text((12,10),'Same released game / three earned checkpoints',font=font(23),fill='#f8f2e7');
    for i,(p,tag) in enumerate([('engage-battle','Engage | HUD 26 / simulation 27'),('phase-oath','Phase 2 | 0.733 s into oath'),('combo-battle','High chain | HUD 107 / simulation 108')]):
        with Image.open(R/(p+'.png')) as src: im.paste(src.convert('RGB').resize((440,248),Image.Resampling.LANCZOS),(10+i*450,49));dr.text((13+i*450,305),tag,font=font(17),fill='#d8bd8c')
    im.save(D/'scene-contact.jpg',quality=91,subsampling=0)

def main():
    rows={};spectra={};wavs={'M3/reference':P/'baseline-mix.wav','M4/prerelease':P/'candidate-mix.wav','M4/final':R/'candidate-mix.wav','M4/music-only-switch':R/'candidate-music.wav','M4/sfx-only-switch':R/'candidate-sfx.wav','M4/five-score-switch':R/'candidate-score-demo.wav'};
    for key,p in wavs.items():
        out=analyse(p);rows[key]=out[0];spectra[key]=out;print(key,out[0]['ffmpeg_ebur128_native48k'],out[0]['ffmpeg_loudnorm_input_192k_meter'])
    figure(D/'60s-mix-spectrum.png',spectra['M3/reference'],spectra['M4/final']);contact_sheet();
    values=rows['M4/final'];bounds=[m for m in [values['ffmpeg_ebur128_native48k'],values['ffmpeg_loudnorm_input_192k_meter']]];out={'methods':'Native48k FFmpeg ebur128=peak=true; loudnorm input meter uses 192k upsampling, output discarded, original audio files never processed or modified. 960 evenly-spaced Hann windows 4096 samples, one-sided per-channel PSD averaged in linear power; <20 Hz not included in listed bands, percentages relative to total band energy including DC. Solo switch counterfactuals pass through their own nonlinear game limiter and are not additive.', 'ffmpegVersion':subprocess.check_output([FF,'-version'],text=True).splitlines()[0],'strictGate':{'rangeLUFS':[-16,-14],'maxDBTP':-1.5,'pass':all(-16<=r['integratedLUFS']<=-14 and r['truePeakDBTP']<=-1.5 for r in bounds)},'renders':rows};(D/'mix-analysis.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n');assert out['strictGate']['pass']
if __name__=='__main__':main()
