import {expect,it} from 'vitest';
import {audioProbe} from '../v6/support/offlineAudioProbe';
import {campaignTape} from '../v6/support/m4CampaignAudio';
import {ImpactSamples,prepareImpactSamples} from '../../src/game/audio/ImpactSamples';
import {Soundscape} from '../../src/game/audio/Soundscape';
import type {VisualSettings} from '../../src/shared/types';

const settings:VisualSettings={muted:false,effects:true,reducedFlash:true,reducedShake:false,musicVolume:0,effectsVolume:100};

it('cuts are timed to actual weapon release, the lamp rings on door opening, and muting silences both',async()=>{
 const p=audioProbe(),s=new Soundscape(p.scene);
 try{
  await prepareImpactSamples(p.ctx as unknown as AudioContext);
  const first=campaignTape('blade').find(row=>row.events.some(e=>e.phase==='strike'&&e.actorId==='player'))!;
  const tape=campaignTape('blade');
  const edge=()=>p.voices().filter(v=>v.file?.endsWith('v72-edge.ogg'));
  for(const row of tape){
   p.advance(1+row.frame/60);
   s.consume(row.events,settings,row.listener);
   if(row===first)break;
   expect(edge()).toHaveLength(0);
  }
  expect(edge()).toHaveLength(1);
  expect(edge()[0].chain()).toContain(p.out);
  s.playWorldCue('go-cue');
  const lamp=()=>p.voices().filter(v=>v.file?.endsWith('v72-lamp.ogg'));
  expect(lamp()).toHaveLength(1);
  p.advance(5);
  s.consume(first.events,{...settings,muted:true},first.listener);
  s.playWorldCue('go-cue');
  expect(lamp()).toHaveLength(1);
  expect(edge()).toHaveLength(1);
 }finally{s.destroy();p.cleanup();}
});

it('a failed decoding of the warning cannot put a lamp or a swing on a boss tell',async()=>{
 const p=audioProbe(),ctx=p.ctx as unknown as AudioContext;
 try{
  p.fail('assets/audio/sfx/v72-omen.ogg');
  await prepareImpactSamples(ctx);
  const bank=new ImpactSamples(ctx,p.out as unknown as GainNode);
  try{
   expect(bank.cue('omen',1,0)).toBe(false);
   expect(p.voices()).toHaveLength(0);
   expect(bank.cue('lamp',1,0)).toBe(true);
   expect(p.voices().at(-1)?.file).toMatch(/lamp\.ogg$/);
   expect(bank.play('stone-impact',.5,0)).toBe(true);
   expect(p.voices().at(-1)?.file).toMatch(/stone-[123]\.ogg$/);
  }finally{bank.destroy();}
 }finally{p.cleanup();}
});
