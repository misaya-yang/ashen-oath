"""Offline miniature chamber orchestra. Fresh oscillators, body resonances and noise per note;
no samples, MIDI libraries, soundfonts, generated voices, plug-ins or network resources."""
from __future__ import annotations

import math
import numpy as np
from scipy import signal

SR = 48000
TAU = 2*np.pi


def hz(midi):
    return 440 * 2**((midi-69)/12)


def time(sec):
    return np.arange(max(3, round(SR*sec)), dtype=np.float32) / SR


def edge(t, secs=.0008):
    return np.minimum(t/secs, 1) * np.minimum((t[-1]-t)/secs, 1)


def shaped_noise(n, rng, lo, hi):
    noise = rng.standard_normal(n, dtype=np.float32)
    sos = signal.butter(2, (lo, hi), fs=SR, btype='bandpass', output='sos')
    y = signal.sosfilt(sos, noise).astype(np.float32)
    return y / (np.std(y)+1e-6)


def string_voice(t, fundamental, rng, family, section, attack):
    # Pressure / slight bow-onset scoop, nonidentical vibrati, an apparent wooden body.
    body = {'cello': (255, 512, 1190, 2430), 'viola': (424, 955, 1660, 2780),
            'violin': (551, 1150, 2310, 3440)}[family]
    partials=min(26, int(14500/fundamental))
    result=np.zeros_like(t)
    voices=3 if section else 1
    for j in range(voices):
        f=fundamental*2**(([-3.7,.2,3.5][j] if section else 0)/1200)
        start=t*(5.0+rng.uniform(-.38,.52))+rng.random()
        vibrato=(.0015+(1-np.exp(-2.7*t))*.0031)*np.sin(TAU*start)
        drift=.0009*np.sin(TAU*(t*.8+rng.random()))
        flow=np.clip(t/.046,0,1)
        freq=f*(1+vibrato+drift-.010*np.exp(-t/.021))
        phi=(TAU/SR)*np.cumsum(freq,dtype=np.float64)
        phase=rng.uniform(-np.pi,np.pi)
        voice=np.zeros_like(t)
        for k in range(1,partials+1):
            binfreq=k*f
            response=.33+sum(a*np.exp(-.5*(np.log2(binfreq/b)/w)**2)
                              for b,a,w in zip(body,(.75,.55,1.3,.69),(.35,.32,.38,.38)))
            w=response/(k**1.19)*np.exp(-k/(15 if attack<.06 else 12))
            voice+=w*np.sin(k*phi+phase*k+.28*np.sin(k*.79))*(1 if k<6 else .43+.57*flow)
        result+=voice
    norm=.69*np.sqrt(voices)
    bow=shaped_noise(t.size,rng,700,5400)*(.012+.052*np.exp(-t/.028))
    return result/norm*(.96+.04*np.sin(TAU*(1.1*t+rng.random())))+bow


def strings(f, length, rng, family='cello', section=False, short=False):
    tail=.14 if short else .32
    t=time(length+tail)
    att=.021 if short else {'violin':.065,'viola':.075,'cello':.085}[family]
    breath=.86+.14*np.sin(np.pi*np.clip(t/max(.01,length),0,1)) if not short else .62+.38*np.exp(-t/.13)
    env=(1-np.exp(-(t/att)**1.35))*np.exp(-np.maximum(0,t-length)/(tail/4))*breath
    return string_voice(t,f,rng,family,section,att)*env*edge(t)


def pluck(f, length, rng, style='lute'):
    # Position-dependent harmonic nulls, slightly inharmonic steel/wood decay and finger noise.
    hammer=style=='hammer'; bass=style=='pizz'; t=time(min(5.0,length+(.46 if bass else 1.65)))
    contact=(.22 if hammer else .35 if bass else .18)+rng.uniform(-.032,.032)
    out=np.zeros_like(t)
    for k in range(1,min(21,int(12500/f))+1):
        partial=f*k*np.sqrt(1+(1.1e-5 if hammer else 2.5e-6)*k*k)
        amp=math.sin(np.pi*contact*k)*(.82+ .18*math.cos(k*1.9))/(k**(1.18 if hammer else 1.29))
        tau=(1.09 if hammer else .74 if not bass else .38)/(1+.22*k)*(235/f)**.20
        out+=amp*np.exp(-t/tau)*np.sin(TAU*partial*t+.14*k)
        if hammer and k<7:out+=.27*amp*np.exp(-t/(tau*1.08))*np.sin(TAU*partial*1.0014*t+.19*k)
    env=(1-np.exp(-t/(.0024 if hammer else .004)))*np.exp(-np.maximum(0,t-length)/(.42 if hammer else .23))
    out+=.035*shaped_noise(t.size,rng,1100,4800)*np.exp(-t/.013)
    return out*env*edge(t)


def metal(f, length, rng, cup=False):
    t=time(length+.50); y=np.zeros_like(t)
    ratios=(.502,1,1.194,1.51,2.02,2.43,3.06,4.18) if not cup else (1,1.47,2.32,2.97,4.16,6.78)
    amps=(.25,.74,.24,.22,.27,.19,.12,.09)
    for j,p in enumerate(ratios):
        tau=length*(.45 if j<3 else .33)/(1+j*.21)
        phase=rng.uniform(-1.6,1.6)
        y+=amps[j]*np.exp(-t/tau)*np.sin(TAU*f*p*t+phase)
        if j in (1,3,4):y+=.17*amps[j]*np.exp(-t/tau)*np.sin(TAU*(f*p+1.8)*t+phase)
    env=(1-np.exp(-t/.0035))*edge(t)
    return (y+.026*shaped_noise(t.size,rng,2200,7000)*np.exp(-t/.020))*env


def drum(f, length, rng, kind):
    kick=kind=='war'; wood=kind=='wood'; brush=kind=='brush'; frame=kind=='frame'
    t=time(length)
    if brush:
        hit=shaped_noise(t.size,rng,1500,6500)
        env=(1-np.exp(-t/.009))*np.exp(-t/.066)
        return hit*env*edge(t)*.43
    modes=[(1,1,1),(1.505,.39,.68),(2.12,.26,.52),(2.73,.18,.40),(3.26,.10,.20)]
    y=np.zeros_like(t);tail=.15 if wood else .46 if kick else .24
    for p,a,d in modes:
        # Integral of the exponentially relaxing drumhead tension.
        phi=TAU*f*p*(t+.04*(-np.expm1(-t/.045))*(.40 if wood else .94))
        y+=np.sin(phi)*a*np.exp(-t/(tail*d))
    noise=shaped_noise(t.size,rng,240 if kick else 700,5400)*np.exp(-t/(.015 if wood else .031))*.18
    if frame:noise+=.06*shaped_noise(t.size,rng,2100,7000)*np.exp(-t/.13)
    return (y+noise)*(1-np.exp(-t/.002))*edge(t)


def instrument(role, note, seconds, rng):
    f=hz(note)
    if role in ('cello','viola','violin'):return strings(f,seconds,rng,role)
    if role=='inner_strings':return strings(f,seconds,rng,'viola',True)
    if role=='high':return strings(f,seconds,rng,'violin',True)
    if role=='basses':return strings(f,seconds,rng,'cello',True)
    if role=='spicc':return strings(f,seconds,rng,'viola',True,True)
    if role in ('lute','hammer','pizz'):return pluck(f,seconds,rng,role)
    if role in ('bell','cup'):return metal(f,seconds,rng,role=='cup')
    return drum(f,seconds,rng,role)


class Room:
    def __init__(self, name, tempo, seed, bars=12, beats=4, rt=1.35):
        self.name=name;self.tempo=tempo;self.bars=bars;self.beats=beats;self.rt=rt
        self.beat=60/tempo;self.length=round(bars*beats*self.beat*SR)
        self.rng=np.random.default_rng(seed);self.revseed=seed+19
        self.stereo=np.zeros((2,self.length),dtype=np.float32);self.send=np.zeros_like(self.stereo)
        self.events=0

    def place(self, channel, at, wave):
        at=at%self.length;n=min(len(wave),self.length-at)
        channel[at:at+n]+=wave[:n]
        if n<len(wave):channel[:len(wave)-n]+=wave[n:]

    def note(self, b, role, pitch, beats, volume, pan=0, wet=.26, human=.007):
        at=round((b*self.beat+self.rng.uniform(-human,human))*SR)
        wave=instrument(role,pitch,beats*self.beat,self.rng)*volume*self.rng.uniform(.955,1.045)
        az=(np.clip(pan+self.rng.uniform(-.04,.04),-1,1)+1)*np.pi/4
        stereo=(float(np.cos(az)),float(np.sin(az)))
        for ch,w in enumerate(stereo):
            self.place(self.stereo[ch],at,wave*w)
            self.place(self.send[ch],at,wave*wet*w)
        self.events+=1

    def mix(self):
        # Eight early reflections + independent, filtered diffuse tails.
        # Circular convolution preserves the *actual* previous bar's room tail at the loop point.
        rng=np.random.default_rng(self.revseed); t=time(self.rt+.19)
        for ch in range(2):
            noise=signal.sosfilt(signal.butter(2,2200 if ch==0 else 2650,fs=SR,output='sos'),rng.normal(0,1,len(t)))
            env=(1-np.exp(-np.maximum(0,t-.019)/.035))*np.exp(-6.91*t/self.rt)
            tail=noise*env;tail*=.58/np.sqrt(np.sum(tail*tail))
            for ms,amp in ((24,.28),(42,.20),(58,.13),(77,.13),(97,.10),(135,.07),(177,.045),(214,.038)):
                ix=round(SR*(ms+(3 if ch==0 else 7)*rng.uniform(-1,1))*.001);tail[ix]+=amp
            room_in=self.send[ch]*.73+self.send[1-ch]*.27
            convolution=signal.oaconvolve(room_in,tail.astype(np.float32))
            self.stereo[ch]+=convolution[:self.length]
            carry=convolution[self.length:];self.stereo[ch,:len(carry)]+=carry
        # Circular highpass on the final bus. Peak preparation only; FFmpeg meters final decode.
        for ch in range(2):
            x=self.stereo[ch];sos=signal.butter(2,34,fs=SR,btype='highpass',output='sos')
            self.stereo[ch]=signal.sosfilt(sos,np.concatenate((x[-SR//3:],x)))[SR//3:]
        return self.stereo
