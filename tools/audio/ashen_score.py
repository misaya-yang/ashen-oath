#!/usr/bin/env python3
"""Rebuild the five original Ogg Opus cues. Only offline NumPy / SciPy and the existing
ffmpeg + libopus executables are required. All pitches below are concert MIDI integers.
Run from anywhere: python3 tools/audio/ashen_score.py [town|dungeon|vault|boss|ending ...].
Does not open or play an audio device."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys

import numpy as np
from scipy import ndimage

from ashen_instruments import Room, SR, instrument

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets/audio/bgm'
QA=ROOT/'design/playtest/v6/M4/score-masters.json'
LIBRARY={
 'town':('守火庭 · 木灰下的灯',66,3,12,913,1.70,-17.0),
 'dungeon':('过闸 · 没寄出的回声',100,4,16,431,1.13,-17.6),
 'vault':('夜幢 · 五步一钟',80,5,12,823,2.88,-18.0),
 'boss':('破誓 · 赤冠之潮',144,4,16,677,1.68,-15.4),
 'ending':('余火 · 第七扇窗',72,4,12,199,2.30,-16.8),
}


def phrase(r, at, notes, role, level, az, room, beat_scale=1):
    for offset, pitch, length, accent in notes:
        r.note(at+offset*beat_scale,role,pitch,length*beat_scale,level*accent,az,room)


def town(r):
    # An unanswered minor-sixth cello line against a nearly empty triple-meter lute.
    # Bars 5/9 remember the opening in new registers, not copies of the first period.
    harmony=[(38,57,62,65),(34,53,58,62),(41,53,57,64),(36,55,60,64),
             (38,57,62,65),(31,53,58,62),(34,53,58,65),(33,52,57,61),
             (38,57,60,65),(41,57,60,67),(31,55,58,64),(33,52,55,61)]
    a=[[(0,50,1.62,1),(2,57,.77,.76)],[(0,58,1.22,.93),(1.5,53,1.12,.75)],
       [(.5,57,1.35,.90),(2.25,55,.48,.68)],[(0,52,2.28,.78)],
       [(0,53,.84,.88),(1,57,.66,.75),(1.98,62,.77,1.03)],[(0,60,1.63,.94),(2,58,.75,.74)],
       [(0,53,1.12,.85),(1.52,55,.55,.66),(2.27,53,.5,.61)],[(0,52,2.4,.86)],
       [(0,50,1.5,.98),(1.75,53,.98,.77)],[(0,57,1.82,.92),(2.23,60,.53,.75)],
       [(0,58,1.25,.88),(1.5,55,1.03,.69)],[(0,52,1.43,.79),(1.8,49,.83,.76)]]
    for b,(root,lo,mid,hi) in enumerate(harmony):
        at=b*3;phrase(r,at,a[b],'cello',.53,-.22,.30)
        r.note(at,'pizz',root,1.8,.47,-.04,.24)
        for t,n,v in ((.49,lo,.72),(1.03,mid,.82),(1.66,hi,.65),(2.40,mid,.54)):
            if b in (3,7,11) and t>1.7:continue
            r.note(at+t,'lute',n,.68,.29*v,.40,.31)
        if b in (3,7,11):r.note(at+2.35,'lute',lo+12,.55,.12,.52,.40)
        if b in (4,5,6,8,9,10):r.note(at+.12,'viola',mid+7,2.53,.135,.15,.35)
        if b in (2,6,9):r.note(at+2.69,'lute',hi+12,.42,.09,-.47,.46)


def dungeon(r):
    # Broken ostinato: a footfall can hear the missing upbeat. Substituting one tone in each
    # four-bar window makes the pulse lean into the next room without a march loop.
    bass=[40,40,36,38,40,43,38,35,40,36,43,38,33,36,35,35]
    ties=[55,57,55,53,55,59,57,54,55,55,59,57,52,55,54,54]
    melody={1:[(1.5,64,1,.8),(2.75,62,.57,.62)],3:[(.75,58,.82,.75),(2.25,57,1.12,.6)],
            5:[(0,67,1.62,.66),(2.75,64,.77,.78)],7:[(1,60,.72,.7),(2,59,1.5,.79)],
            9:[(.5,64,1.57,.82),(2.75,62,.77,.71)],10:[(2,67,.65,.79)],11:[(.5,65,.7,.63),(2.25,62,1.1,.77)],
            12:[(1.5,60,1.83,.68)],14:[(.75,59,.92,.74),(2,54,1.5,.70)],15:[(1.25,54,.60,.58)]}
    for b,n in enumerate(bass):
        at=b*4
        for beat,interval,v in [(0,0,1),(.75,12,.38),(1.5,7,.66),(2.5,0,.80),(3.25,12,.59)]:
            if b%4==3 and beat>2:continue
            r.note(at+beat,'pizz',n+interval,.42,.55*v,-.20,.15)
        r.note(at+.10,'cello',n,3.2,.21,.18,.36)
        if b%2==0:r.note(at+.23,'viola',ties[b],4.78,.12,-.35,.44)
        r.note(at,'frame',38,1.06,.42,0,.21)
        for t,p,v in [(1.25,71,.24),(2,62,.51),(3.5,68,.33)]:
            if b%4==3 and t==2:continue
            r.note(at+t,'wood',p,.35,v,-.45 if t<2 else .39,.32)
        for t in ((.5,2.75) if b%2 else (.5,1.75,3)):r.note(at+t,'brush',55,.34,.16,.38,.19)
        if b in melody:phrase(r,at,melody[b],'hammer',.41,.18,.51)
        if b%4==2:r.note(at+3.62,'cup',69,.66,.12,-.56,.61)


def vault(r):
    # 3+2 in a large empty interior; no backbeat. Subsonic tension comes from two quiet
    # independently bowed voices moving by semitone, not an all-frequency reverb wash.
    bass=[34,34,30,32,34,35,30,29,34,27,30,29]
    top=[53,56,53,51,53,54,53,52,53,51,53,52]
    bells=[[(0,58,1)],[(3.4,65,.38)],[(1,54,.72)],[(.5,56,.52),(4.1,63,.26)],
           [(0,58,.83)],[(2.7,59,.54)],[(.5,54,.64),(3.75,65,.30)],[(2,53,.48)],
           [(0,58,.93),(3.75,65,.34)],[(1.25,51,.59)],[(0,54,.64)],[(3,53,.45)]]
    for b,(n,tone) in enumerate(zip(bass,top)):
        at=b*5
        r.note(at+.10,'basses',n,4.62,.50,-.06,.37)
        if b%3!=1:r.note(at+1.47,'cello',tone-12,3.25,.19,.29,.54)
        if b>=4:r.note(at+1.02,'viola',tone,2.28,.13,-.38,.52)
        for of,p,v in bells[b]:r.note(at+of,'bell',p,4.50,.54*v,(-.28 if b%2==0 else .32),.70)
        for of,p,v in ((.06,n,1),(2.04,n+12,.34),(3.03,n+7,.72)):
            r.note(at+of,'war',p,1.71,.34*v,-.09,.45)
        if b%4!=3:r.note(at+4.27,'cup',tone+12,1.32,.093,.56,.73)


def boss(r):
    # 144 bpm articulated strings on 3+3+2, wide brass-like bowed fifths and committed
    # antiphonal octave drums, in four related periods. Leave bar 16 open for the pickup.
    bass=[38,34,41,36,38,31,34,33,38,41,43,36,34,31,33,33]
    cell=[(0,0,.31,1),(.5,7,.29,.60),(1,12,.30,.78),(1.5,3,.31,.92),
          (2,7,.31,.67),(2.5,12,.31,.75),(3,7,.34,.91),(3.5,12,.25,.62)]
    melody=[[(0,62,1.32,1),(1.52,65,.73,.88),(2.5,69,.98,.98)],[(0,70,2.5,1),(3,65,.67,.69)],
            [(.5,69,1.05,.9),(1.75,72,.75,.94),(2.75,69,.91,.84)],[(0,67,2.64,.91)],
            [(0,65,.73,.77),(1,69,1.36,.93),(2.5,74,1.12,1)],[(0,72,1.43,.94),(1.75,70,1.65,.86)],
            [(0,70,.70,.9),(1,65,1.42,.93),(2.5,62,.99,.81)],[(0,61,2.82,.94)],
            [(0,69,.80,.85),(1,74,1.39,1),(2.5,77,1.08,.97)],[(0,76,1.49,.95),(2,72,1.31,.90)],
            [(0,74,1.22,.91),(1.5,70,.76,.81),(2.5,67,1.18,.89)],[(0,67,2.39,.87),(3,64,.71,.70)],
            [(0,65,1.40,.85),(1.75,70,1.71,.93)],[(0,67,2.42,.93)],
            [(.25,64,.72,.73),(1.25,67,.76,.86),(2.25,73,1.28,.95)],[(0,69,2.35,.97)]]
    for b,n in enumerate(bass):
        at=b*4
        for of,iv,d,v in cell:
            if b in (3,7,15) and of>=3:continue
            third=4 if n in (34,41,36,33) else 3
            r.note(at+of,'spicc',n+12+(third if iv==3 else iv),d,.30*v,-.43,.15)
            if of in (0,1.5,3):r.note(at+of+.035,'pizz',n+12,d+.17,.27*v,.33,.17)
        r.note(at,'basses',n,2.54,.36,-.07,.23)
        phrase(r,at,melody[b],'high',.36,.12,.37)
        if b>=4 and b not in (7,15):r.note(at+.06,'inner_strings',n+19,2.38,.16,.44,.31)
        for of,p,v in ((0,34,1),(1.5,41,.51),(2.53,35,.45),(3,39,.82)):
            if b%4==3 and of in (1.5,2.53):continue
            r.note(at+of,'war',p,1.37,.88*v,-.11 if of==0 else .16,.31)
        for of in (1,3):
            if b%4==3 and of==3:continue
            r.note(at+of,'frame',52,.81,.32,.44,.30)
        if b in (3,7,11):r.note(at+3.50,'frame',50,.50,.31,-.50,.28)
        if b in (0,4,8,12):r.note(at,'cup',74,1.2,.16,-.52,.50)


def ending(r):
    # Parallel fifths open into C(add9), then a minor iv before the doorstep cadence.
    # Largely legato; no cinematic drum machine at the end of a journey.
    h=[(36,55,64),(31,55,62),(33,57,64),(29,53,60),(36,55,64),(40,55,64),
       (29,53,65),(31,55,62),(33,57,64),(29,53,60),(29,56,65),(31,55,62)]
    chant=[[(0,64,1.52,.85),(2,67,1.6,.88)],[(0,69,2.35,.88),(2.75,67,.84,.73)],
           [(0,64,2.78,.92)],[(.5,65,1.32,.77),(2,69,1.54,.9)],
           [(0,72,2.35,1.0),(2.75,71,.80,.73)],[(0,67,2.7,.88)],
           [(0,69,1.47,.88),(1.75,72,1.70,.92)],[(0,71,1.52,.91),(2,67,1.60,.87)],
           [(0,69,2.46,.91),(2.75,64,.84,.78)],[(0,65,1.38,.89),(1.75,69,1.85,.93)],
           [(0,68,2.48,.91),(2.75,65,.83,.75)],[(0,62,2.29,.83),(2.75,59,.84,.68)]]
    for b,(root,inner,high) in enumerate(h):
        at=b*4
        r.note(at+.04,'cello',root+12,3.58,.36,-.31,.35)
        r.note(at+.22,'inner_strings',inner,3.33,.22,.26,.41)
        phrase(r,at,chant[b],'violin',.40,-.03,.39)
        notes=[(.50,root+24,.77),(1.25,inner+12,.54),(2.0,high+7,.63),(3.21,inner+12,.51)]
        for of,p,v in notes:
            if (b in (2,5,11) and of==2) or (b<3 and of==3.21):continue
            r.note(at+of,'hammer',p,.88,.25*v,.49,.42)
        if b in (3,6,10):r.note(at+2.88,'lute',high-12,1.0,.18,-.51,.40)


def run(command, pcm=None):
    return subprocess.run(command,input=pcm,capture_output=True,check=True)


def meter(raw):
    p=run(['ffmpeg','-hide_banner','-nostdin','-nostats','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
            '-af','ebur128=peak=true','-f','null','-'],raw)
    text=p.stderr.decode().rsplit('Summary:',1)[-1]
    return (float(re.search(r'\bI:\s*([-\d.]+) LUFS',text).group(1)),
            float(re.search(r'Peak:\s*([-\d.]+) dBFS',text).group(1)))


def analyze(file,loop_samples):
    raw=run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-i',str(file),
             '-map','0:a:0','-f','f32le','-ar',str(SR),'-ac','2','pipe:1']).stdout
    d=np.frombuffer(raw,'<f4').reshape(-1,2)
    assert len(d)==loop_samples,(len(d),loop_samples,file)
    actual_i,actual_tp=meter(raw)
    delta=np.max(np.abs(np.diff(d,axis=0)),axis=1)
    seam=float(np.max(np.abs(d[0]-d[-1])))
    local=np.concatenate((delta[-960:],delta[:960]))
    a,b=np.sum(d*d,axis=0);lr=float(np.sum(d[:,0]*d[:,1])/np.sqrt(a*b))
    probe=json.loads(run(['ffprobe','-v','error','-show_entries','stream=codec_name,channels,sample_rate',
                          '-of','json',str(file)]).stdout)['streams'][0]
    return dict(samples=len(d),seconds=round(len(d)/SR,6),bytes=file.stat().st_size,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
                ogg_file_average_kbps=round(file.stat().st_size*8/(len(d)/SR)/1000,2),stream=probe,lufs_I=actual_i,
                dBTP=actual_tp,channel_correlation=round(lr,4),decoded_splice_step=round(seam,7),
                local_20ms_adjacent_step_p99=round(float(np.percentile(local,99)),7),
                full_song_adjacent_step_p99=round(float(np.percentile(delta,99)),7))


def render(name):
    title,bpm,meter_sig,bars,seed,rt,target=LIBRARY[name]
    r=Room(name,bpm,seed,bars,meter_sig,rt)
    globals()[name](r);pcm=r.mix()
    # Master on a circular six-ms lookahead using a low, smooth peak ceiling (no hard clipping).
    # This protects a coincident drum and pluck but leaves soft passages and musical dynamics intact.
    peak_pair=np.max(np.abs(pcm),axis=0)
    knee=float(np.percentile(peak_pair,99.4))
    nearest=ndimage.maximum_filter1d(peak_pair,size=529,mode='wrap')
    gain=1/(1+.18*np.maximum(0,nearest/knee-1))
    pcm*=ndimage.gaussian_filter1d(gain,72,mode='wrap')
    # Choose a true low-crossing no more than 18 ms from bar one, allowing compressed
    # head/tail reconstruction to remain continuous; no silence inserted and no duration change.
    n=SR*18//1000;w=np.concatenate([pcm[:,-n:],pcm[:,:n]],axis=1)
    quiet=np.max(np.abs(w),axis=0)+.08*np.max(np.abs(np.diff(w,axis=1,prepend=w[:,:1])),axis=0)
    bias=np.abs(np.arange(-n,n))*5e-7
    cut=int(np.argmin(quiet+bias))-n
    pcm=np.roll(pcm,-cut,axis=1)
    raw=np.asarray(pcm.T,dtype='<f4').tobytes()
    source_i,source_peak=meter(raw)
    db=min(target-source_i,-1.9-source_peak)
    data=np.asarray(pcm.T*(10**(db/20)),dtype='<f4').tobytes()
    file=OUT/('bgm-'+name+'.ogg')
    run(['ffmpeg','-v','error','-nostdin','-y','-fflags','+bitexact','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
         '-map_metadata','-1','-c:a','libopus','-b:a','112k','-vbr','off','-compression_level','10','-application','audio',
         '-frame_duration','20','-flags:a','+bitexact','-fflags','+bitexact','-metadata','title='+title,'-metadata','composer=Ashen Oath original score',
         '-f','ogg',str(file.with_suffix('.tmp'))],data)
    file.with_suffix('.tmp').replace(file)
    out=dict(title=title,bpm=bpm,time_signature=str(meter_sig)+'/4',bars=bars,events=r.events,
             downbeat_offset_samples=(-cut)%r.length,**analyze(file,r.length))
    assert 96<=out['ogg_file_average_kbps']<=128 and out['bytes']<=800000 and out['dBTP']<=-1
    out['decoded_seam_pass']=out['decoded_splice_step']<=out['local_20ms_adjacent_step_p99']
    assert out['decoded_seam_pass'], (name, 'loop join outlier')
    print(name,out,flush=True);return out

def phase_drum():
    # Isolate the master's low downbeat and one quiet off-axis head, not a sixth score.
    # Final 42ms fades to exact silence: a nonlooping tail, pre-decoded once by the runtime.
    rng=np.random.default_rng(6677);length=.666;n=round(SR*length)
    low=instrument('war',34,length,rng)
    skin=instrument('frame',48,.31,rng)
    pcm=np.zeros((n,2),dtype=np.float32)
    for ch,lag in enumerate((.016,.023)):
        pcm[:,ch]=low*(.83 if ch else .87)
        k=round(SR*lag);pcm[k:k+len(skin),ch]+=skin*(.18 if ch else .13)
        echo=round(SR*(.068 if ch else .055))
        pcm[echo:,ch]+=.16*low[:-echo]
    end=round(.042*SR);pcm[-end:]*=np.linspace(1,0,end,dtype=np.float32)[:,None]**2
    pcm*=.76/np.max(np.abs(pcm));file=OUT/'boss-phase-drum.ogg'
    run(['ffmpeg','-v','error','-nostdin','-y','-fflags','+bitexact','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
         '-map_metadata','-1','-c:a','libopus','-b:a','112k','-vbr','off','-compression_level','10','-application','audio',
         '-frame_duration','20','-flags:a','+bitexact','-fflags','+bitexact','-metadata','title=破誓·高鼓应答（single hit）','-f','ogg',str(file.with_suffix('.tmp'))],pcm.tobytes())
    file.with_suffix('.tmp').replace(file)
    return dict(path='assets/audio/bgm/'+file.name,kind='non-looping original boss accent',**analyze(file,n))


if __name__=='__main__':
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):sys.exit('ffmpeg with libopus and ffprobe are required for offline authoring')
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('cues',nargs='*');args=ap.parse_args()
    cues=args.cues or list(LIBRARY)
    if set(cues)-LIBRARY.keys():ap.error('unknown cue: '+str(set(cues)-LIBRARY.keys()))
    OUT.mkdir(exist_ok=True,parents=True);QA.parent.mkdir(exist_ok=True,parents=True)
    summary=json.loads(QA.read_text()) if QA.exists() else dict(method='All statistics from independently decoded delivery Ogg; audio-only ebur128=peak=true, 48 kHz stereo, no playback device.',tracks={})
    for cue in cues:summary['tracks'][cue]=render(cue)
    if 'boss' in cues:summary['accent']=phase_drum()
    if len(summary['tracks'])==5:assert sum(v['bytes'] for v in summary['tracks'].values())<=4000000
    QA.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
