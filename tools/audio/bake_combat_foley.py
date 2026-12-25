"""Build 45 short Ashen Oath Foley performances from local CC0 material + original DSP.
No audio device, TTS, microphone, soundfont, internet, or remote dependency. Authoring:
python3 tools/audio/bake_combat_foley.py. Requires NumPy, SciPy and FFmpeg/libopus.
"""
from __future__ import annotations
import json, subprocess
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT/'assets/audio/sfx'
INDEX = ROOT/'src/game/audio/impact-samples.json'
SR, TAU = 48000, 2*np.pi
# Three performances, each using different source takes, modal intervals, articulations and release lengths.
DURATION = {
 'blade-light':(.20,.24,.18), 'blade-heavy':(.35,.40,.32), 'blade-finish':(.49,.44,.53),
 'flesh-tear':(.16,.19,.15), 'flesh-heavy':(.33,.35,.30), 'parry-ring':(.76,.91,.80),
 'shield-bash':(.37,.40,.32),'fire-burst':(.50,.54,.44),'ice-shatter':(.45,.52,.41),
 'lightning-crack':(.29,.33,.23),'danger-chime':(.62,.58,.68),'boss-roar':(.93,1.04,.86),
 'boss-bell':(1.10,1.16,1.04),'hero-hurt':(.28,.32,.26),'hero-effort':(.39,.34,.42)
}
TAKES = {
 'swing':['knifeSlice.ogg','knifeSlice2.ogg','drawKnife1.ogg'],
 'body':['impactPunch_medium_%03d.ogg'%i for i in range(3)], 'flesh':['impactSoft_medium_%03d.ogg'%i for i in range(3)],
 'weight':['impactPunch_heavy_%03d.ogg'%i for i in range(3)], 'wood':['impactWood_medium_%03d.ogg'%i for i in range(3)],
 'metal':['impactMetal_medium_%03d.ogg'%i for i in range(3)], 'plate':['impactPlate_light_%03d.ogg'%i for i in range(3)],
 'bell':['impactBell_heavy_%03d.ogg'%i for i in range(3)]}
@lru_cache(maxsize=100)
def raw(name):
    command=['ffmpeg','-hide_banner','-loglevel','error','-i',str(DIR/name),'-vn','-ac','1','-ar',str(SR),'-f','f32le','-']
    y=np.frombuffer(subprocess.check_output(command),dtype='<f4').astype('float64')
    return y
def filt(x,lo=0,hi=0):
    if lo: x=signal.sosfilt(signal.butter(3,lo,fs=SR,btype='highpass',output='sos'),x)
    if hi: x=signal.sosfilt(signal.butter(3,hi,fs=SR,btype='lowpass',output='sos'),x)
    return x
def unit(y):
    return y/(1e-7+np.max(np.abs(y)))
def onset(t,attack):
    return -np.expm1(-np.maximum(t,0)/attack)
def time(n):
    return np.arange(n)/SR
class Scene:
    def __init__(self,group,i):
        self.sec=DURATION[group][i];self.buf=np.zeros(round(SR*self.sec))
        self.rng=np.random.default_rng(178218+i*103+list(DURATION).index(group)*766)
        self.sources=set()
    def add(self,y,t=0,gain=1):
        start=max(0,round(t*SR));n=min(len(y),len(self.buf)-start)
        if n>0:self.buf[start:start+n]+=gain*y[:n]
    def piece(self,material,take,at,rate,gain,length,lo=0,hi=0,attack=.0009,release=None):
        name=TAKES[material][take%3];self.sources.add(name);y=raw(name)
        start=np.flatnonzero(np.abs(y)>np.max(np.abs(y))*.025)
        y=y[max(0,int(start[0])-18) if len(start) else 0:]
        t=time(round(length*SR));z=np.interp(t*SR*rate,np.arange(len(y)),y,right=0)
        z=filt(z,lo,hi)*onset(t,attack)*np.exp(-t/(release or length*.78))
        z*=np.minimum(1,(length-t)/min(.018,length/4)).clip(0)
        self.add(unit(z),at,gain)
    def air(self,at,duration,lo,hi,attack,decay,gain):
        t=time(round(duration*SR))
        z=filt(self.rng.normal(0,1,len(t)),lo,hi)*onset(t,attack)*np.exp(-t/decay)
        self.add(unit(z),at,gain)
    def mode(self,at,duration,base,ratios,weights,decay,gain,bend=0):
        t=time(round(duration*SR));out=np.zeros(len(t))
        for j,(r,w) in enumerate(zip(ratios,weights)):
            phase=self.rng.uniform(-.4,.4);freq=base*r
            out+=w*np.sin(phase+TAU*freq*(t+bend*.038*(1-np.exp(-t/.038))))*np.exp(-t/(decay/(1+.16*j)))
        self.add(unit(out*onset(t,.0018)),at,gain)
    def voice(self,at,duration,f0,f1,formants,rough,breath,gain):
        # Original nonverbal glottal excitation: pulse periods and amplitude change independently;
        # coupled resonators plus breath form a moving throat. No actor or human recording.
        t=time(round(duration*SR));q=t/duration;f=f0*(f1/f0)**q
        ph=np.cumsum(f*(1+rough*.08*np.sin(TAU*(19+f0*.016)*t)+rough*.026*self.rng.normal(size=len(t))))/SR
        saw=signal.sawtooth(TAU*ph,width=.28);voiced=filt(saw,50,3200)
        grain=.85+rough*.24*np.sin(TAU*ph*.51)+rough*.15*np.sin(TAU*ph*.27)
        excitation=voiced*grain + self.rng.normal(0,breath,len(t))
        out=np.zeros(len(t));muscle=(np.sin(np.pi*q)**.45).clip(0,1)
        for weight,center,bw in zip((1,.80,.47),formants,(115,190,300)):
            a,b=signal.iirpeak(center/(SR/2),center/bw);out+=weight*signal.lfilter(a,b,excitation)
        out+=.065*voiced;out=filt(out,67,5800)*muscle*onset(t,.006)
        self.add(unit(out),at,gain)
    def bake(self,group,i):
        z=self.buf.copy()
        if group in ('parry-ring','ice-shatter','danger-chime','boss-roar','boss-bell'):
            for delay,mix in ((.014,.12),(.027,.074),(.046,.04)):
                j=round(delay*SR);z[j:]+=self.buf[:-j]*mix
        z=filt(z,36,16600)
        # Designed headroom on the encoded master. No playback device or dynamic normalizer.
        z=np.tanh(z*.96);z=unit(z)*.72
        z[:24]*=np.linspace(0,1,24)
        n=round(min(.019,self.sec*.10)*SR);z[-n:]*=np.linspace(1,0,n)**2
        name='v6-%s-%d.ogg'%(group,i+1)
        command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0',
                 '-map_metadata','-1','-c:a','libopus','-application','audio','-frame_duration','10','-b:a','80k',
                 '-vbr','on','-fflags','+bitexact','-flags:a','+bitexact',str(DIR/name)]
        subprocess.run(command,input=z.astype('<f4').tobytes(),check=True)
        return name

def perform(group,i):
    b=Scene(group,i);tune=(.96,1.07,1)[i];sec=b.sec;rd=b.rng
    if group.startswith('blade-'):
        # No flesh or struck body here: even a miss is a knife moving through air.
        long=group!='blade-light';fin=group=='blade-finish';rate=(1.12,.90,1.28)[i]*(.70 if long else 1.23)
        b.piece('swing',i,0,rate,.92,sec*.81,510 if not long else 260,11600,.001)
        b.air(.003,sec*.72,320 if long else 790,6500,.010 if long else .004,sec*.22,.53)
        cutoff=.034 if fin else .018
        b.mode(cutoff,sec*.49,tune*(235 if long else 440),(1,2.9,5.4),(1,.63,.23),.04,.18,-.31)
        if long:b.air(.025,sec*.74,125,1440,.016,.080,.51)
        if fin:
            b.piece('swing',i+1,.11+(.026,.006,.053)[i],rate*1.27,.50,sec*.58,760,12600,.002)
            b.mode(.13,sec*.52,365*tune,(1,1.41,4.78),(1,.43,.21),.061,.18,-.24)
    elif group.startswith('flesh-'):
        heavy=group=='flesh-heavy'
        b.piece('flesh',i,0,.79 if heavy else 1.17,.89,sec*.75,72,4900)
        b.piece('body' if not heavy else 'weight',i+1,.006 if heavy else .003,.85*tune,.62 if heavy else .37,sec*.87,52,1140,.001)
        for j in range(3 if heavy else 2):
            b.piece('flesh',i+j+1,.012+j*(.024 if heavy else .008)+rd.uniform(0,.004),1.75+j*.22,.28/(j+1),.06,600,5900,.00065,.011)
        b.air(.017,sec*.59,780,3600,.002,sec*.16,.34)
        if heavy:b.mode(.009,.23,94*tune,(1,2.09,3.34),(1,.49,.24),.062,.24,.58)
    elif group=='parry-ring':
        b.piece('metal',i,0,1.12*tune,.82,.22,480,13500)
        b.piece('plate',i+1,.006,1.26*tune,.45,.22,900,11500)
        b.piece('bell',i+2,.018,1.19*tune,.23,sec*.84,560,7800)
        b.mode(.004,sec*.96,920*tune,(1,1.47,2.59,3.41,4.77),(1,.84,.48,.42,.13),sec*.29,.64)
    elif group=='shield-bash':
        b.piece('weight',i,0,.83*tune,.78,sec*.8,55,1300)
        b.piece('wood',i+1,.002,.68*tune,.55,sec*.73,130,3000)
        b.piece('metal',i+1,.005,1.09*tune,.49,.13,610,5800)
        b.mode(.006,sec*.86,146*tune,(1,1.6,2.33,4.7),(1,.69,.41,.27),.068,.64,.06)
        b.piece('plate',i,.039+rd.uniform(.004,.019),1.32,.22,.12,1200,8200)
    elif group=='fire-burst':
        b.piece('body',i,0,.62*tune,.49,.22,50,870)
        b.air(0,sec*.91,92,3900,.006,.099,.86);b.air(.005,sec*.43,520,10200,.005,.043,.55)
        b.mode(.001,.24,87*tune,(1,1.41,2.07),(1,.36,.16),.058,.43,.65)
        for j in range(8):b.air(.019+j*rd.uniform(.022,.045),.03,1200,8500,.0003,.004,.13+rd.random()*.11)
    elif group=='ice-shatter':
        b.piece('plate',i,0,2.0*tune,.72,.15,1100,12400)
        b.air(0,.09,1900,14400,.0006,.018,.45)
        for j in range(7):
            at=(j**1.22)*.030+rd.uniform(.001,.005);f=rd.uniform(1400,3100)*(1-.045*j)
            b.mode(at,.095+rd.random()*.066,f,(1,1.42,2.37),(1,.56,.26),.032+j*.004,.55/(1+j*.20))
            if j in (1,3):b.piece('plate',i+j,at,1.7+rd.random(),.22,.076,1200,12000)
    elif group=='lightning-crack':
        b.piece('metal',i,0,1.84*tune,.65,.080,800,13000)
        b.mode(0,.15,220*tune,(1,2.83,4.7),(1,.51,.23),.027,.44,1.33)
        for j in range(5):
            at=(0,.008,.021,.049,.096)[j]*(1+.13*i)
            b.air(at,.066,460+j*180,14900,.00028,.0035+j*.0017,.91/(1+.31*j))
        b.air(.041,sec*.75,113,1450,.005,.045,.40)
    elif group=='danger-chime':
        b.piece('plate',i,0,.76*tune,.47,.18,450,5700)
        for j,(at,f,g) in enumerate([(0,968,1),(.108+i*.009,725,.89)]):
            b.mode(at,sec-at,f*(1+.024*i),(1,1.501,2.76),(1,.43,.19),.085+j*.048,g*.84)
    elif group=='boss-bell':
        b.piece('bell',i,0,.67*tune,.88,sec,125,6800)
        b.piece('weight',i+1,.002,.67,.41,.22,62,1200)
        b.mode(.002,sec,155*tune,(1,1.51,2.4,2.98,4.13),(1,.56,.53,.40,.24),.35,.84)
        b.mode(.051,sec*.92,355*tune,(1,1.02,1.67),(1,.47,.22),.25,.26)
    elif group=='boss-roar':
        b.air(0,sec*.34,105,1400,.014,.092,.49)
        b.voice(.018,sec*.87,93*tune,44*tune,(325,744,1610),.89,.29,.9)
        b.voice(.050,sec*.74,111*tune,57*tune,(488,1012,2020),1.06,.30,.57)
        b.piece('wood',i,.013,.54,.24,.26,65,900)
        b.piece('weight',i+2,.042,.55,.25,.32,56,580)
        b.air(sec*.53,sec*.4,180,2100,.020,.084,.35)
    elif group=='hero-hurt':
        b.air(0,.080,700,7200,.0012,.013,.36)
        b.voice(.005,sec*.78,135*tune,74*tune,(415,1080,1750),.53,.10,.83)
        b.air(.044,sec*.70,510,2650,.012,.042,.28)
    elif group=='hero-effort':
        b.air(0,sec*.34,520,5400,.011,.043,.57)
        b.voice(.057,sec*.65,116*tune,157*tune,(552,1330,2380),.37,.19,.80)
        b.air(sec*.57,sec*.39,680,3650,.008,.039,.41)
    return b

def main():
    groups=json.loads(INDEX.read_text())
    for family in DURATION:
        groups[family]=[perform(family,i).bake(family,i) for i in range(3)]
    INDEX.write_text(json.dumps(groups,indent=2)+'\n')
if __name__=='__main__':main()
