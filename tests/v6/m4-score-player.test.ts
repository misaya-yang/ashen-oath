import {describe,it,expect} from 'vitest';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {ScorePlayer,scoreForArea,scorePaused} from '../../src/game/audio/ScorePlayer';
import {audioProbe} from './support/offlineAudioProbe';

describe('M4 music transport clock, without an audio device',()=>{
  it('the keeper dialogue below a real ending does not silence the score; a blur or a pause over the ending does',()=>{
    expect(scoreForArea('town',{ending:true})).toBe('ending');
    expect(scorePaused(true,['panel:18','panel:19'],'ending')).toBe(false);
    expect(scorePaused(false,['panel:18','panel:19','focus'],'ending')).toBe(true);
    expect(scorePaused(true,['panel:18','panel:19','panel:20'],'pause')).toBe(true);
    expect(scorePaused(true,['panel:18'],'dialogue')).toBe(true);
    expect(scorePaused(true,['transition'])).toBe(false);
  });
  it('keeps the original 144-BPM grid through a late second phase, a long frame and music pause',async()=>{
    const p=audioProbe(),m=new ScorePlayer(p.ctx as unknown as AudioContext,p.ctx.createGain() as unknown as GainNode);
    const phaseDrums=()=>p.voices().filter(n=>n.file?.endsWith('boss-phase-drum.ogg'));
    try{
      m.select('boss',false,true);await m.preparation;
      const first=p.loops()[0];expect(first.file).toBe('assets/audio/bgm/bgm-boss.ogg');expect(first.loopEnd).toBeCloseTo(first.buffer!.duration,6);
      for(let f=0;f<=90;f++){p.advance(f/60);m.tick();}expect(phaseDrums()).toHaveLength(0);
      m.select('boss',true,true);
      for(let f=91;f<=235;f++){p.advance(f/60);m.tick();}
      const beats=phaseDrums().map(n=>n.opens[0]);
      expect(beats.length).toBeGreaterThanOrEqual(4);
      for(const time of beats){const eighth=(time-.01025)/(60/144/2);expect(eighth).toBeCloseTo(Math.round(eighth),5);expect([2,6,7]).toContain(Math.round(eighth)%8);}
      expect(p.loops()).toHaveLength(1);
      p.advance(15);m.tick();expect(phaseDrums().length-beats.length).toBeLessThanOrEqual(1); // no old notes dumped at a stalled frame
      p.advance(16);m.select('boss',true,false);p.advance(68);m.select('boss',true,true);await m.preparation;
      const resumed=p.loops().at(-1)!;expect(resumed.offset).toBeCloseTo(16%first.buffer!.duration,6);expect(p.fetches.filter(s=>s.endsWith('bgm-boss.ogg'))).toHaveLength(1);
      const count=phaseDrums().length;for(let f=0;f<80;f++){p.advance(68+f/60);m.tick();}
      for(const n of phaseDrums().slice(count)){const eighth=(n.opens[0]-68+resumed.offset-.01025)/(60/144/2);expect(eighth).toBeCloseTo(Math.round(eighth),5);}
    }finally{m.dispose();p.cleanup();}
  });
  it('an SFX-only warm-up never fetches a music file and the first real action is audible to its isolated bus',async()=>{
    const p=audioProbe(),s=new Soundscape(p.scene);
    try{
      s.configure({effects:true,muted:false,reducedShake:false,reducedFlash:false,musicVolume:0,effectsVolume:80});
      s.setRegion('throne',true);await s.prepareScore();
      expect(p.fetches.filter(k=>k.includes('/bgm/'))).toHaveLength(0);
      s.playWorldCue('go-cue');expect(p.tones().some(n=>n.chain().includes(p.out))).toBe(true);
    }finally{s.destroy();p.cleanup();}
  });
  it('held and failed routes never accept an old decode, missing accent does not discard a valid song, and hard stop disconnects each live node',async()=>{
    const p=audioProbe(),m=new ScorePlayer(p.ctx as unknown as AudioContext,p.ctx.createGain() as unknown as GainNode);
    try{
      p.fail('assets/audio/bgm/boss-phase-drum.ogg');
      m.select('town',false,true);await m.preparation;const old=p.loops()[0];p.advance(2);
      p.block('assets/audio/bgm/bgm-dungeon.ogg');m.select('dungeon',false,true);const pending=m.preparation;
      p.advance(3);expect(old.stops).toEqual([]);m.select('town',false,true);await m.preparation;
      p.unblock('assets/audio/bgm/bgm-dungeon.ogg');await pending;expect(p.loops()).toHaveLength(1);
      m.select('boss',true,true);await m.preparation;expect(m.state).toBe('playing');
      p.advance(3.25);m.tick();expect(p.voices().filter(n=>n.file?.endsWith('boss-phase-drum.ogg'))).toHaveLength(0);
      m.dispose();expect(p.loops().every(n=>!n.chain().includes(p.out))).toBe(true);
    }finally{m.dispose();p.cleanup();}
  });
});
