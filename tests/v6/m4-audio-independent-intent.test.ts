import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {chosenBoons} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {SAVE_KEY} from '../../src/save/storage';
import {audioProbe,settleAudio,type ProbeNode} from './support/offlineAudioProbe';
import type {VisualSettings} from '../../src/shared/types';
vi.mock('phaser',()=>({default:{}}));
const src=new URL('../../design/playtest/v6/M3/',import.meta.url);
const baseSettings:VisualSettings={effects:true,reducedShake:true,reducedFlash:true,muted:false,musicVolume:65,effectsVolume:0};
const pathFor=(id:string)=>'assets/audio/bgm/bgm-'+id+'.ogg';
const turn=()=>new Promise<void>(r=>setTimeout(r,0));
function game(raw:string){
 const db=new Map([[SAVE_KEY,raw]]);const campaign=Campaign.load({getItem:k=>db.get(k)??null,setItem:(k,v)=>{db.set(k,v);}})!;
 const run=campaign.state.run!,room=campaign.currentRoom()!,battle=campaign.roomBattle()!;
 const sim=new CombatSystem({roomTactic:campaign.currentRoomTactic(),autoExecute:campaign.state.settings.autoExecute,
  player:campaign.getLoadout(),boons:chosenBoons(run),enemies:battle.enemies,width:room.width??1280,difficulty:run.difficulty||campaign.state.difficulty,
  spawn:{x:176,y:445},waves:room.waves,seed:campaign.state.runCounter+17,wavePacks:battle.wavePacks,announceOpeningPack:battle.announceOpeningPack});
 sim.restore(campaign.checkpoint()!);return {campaign,sim,db};
}
function earnMutedPhaseSave(){
 const raw=readFileSync(new URL('frostking-earned.json',src),'utf8');const q=game(raw);
 const plan=JSON.parse(readFileSync(new URL('baseline-prep.json',src),'utf8')) as {scenarios:{id:string;crossing:{tick:number};keyChanges:[number,string[]][]}[]};
 const s=plan.scenarios.find(e=>e.id==='frostking')!, seq=new Map(s.keyChanges),held=new Set<string>();
 const io=new InputController(new EventTarget() as Window);let contacts=0,phaseChanges=0;
 try{
  expect(q.sim.enemies.find(e=>e.boss)?.phase).toBe(1);
  q.campaign.setSettings({...baseSettings,muted:true});
  for(let n=0;n<=s.crossing.tick+55;n++){
   const keys=n===s.crossing.tick+1?[]:seq.get(n);
   if(keys){for(const k of held)if(!keys.includes(k)){io.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){io.setKey(k,true);held.add(k);}}
   q.sim.update(1/60,io.sample());for(const e of q.sim.drainEvents()){
    if(e.type==='hit'&&e.actorId==='player'&&e.targetId===q.sim.enemies.find(a=>a.boss)?.uid)contacts++;
    if(e.type==='sound'&&e.kind==='oath-phase-impact')phaseChanges++;
   }
  }
  expect(contacts).toBeGreaterThan(0);expect(phaseChanges).toBe(1);expect(q.sim.enemies.find(e=>e.boss)?.phase).toBe(2);
  expect(q.campaign.saveCheckpoint(q.sim.checkpoint())).toBe(true);return q.db.get(SAVE_KEY)!;
 }finally{io.dispose();q.sim.dispose();}
}
// Real mixer sources ultimately route through gains. Distinguish leaving a source cached at zero
// from making it audible; no device or hand-authored "muted" boolean is trusted as output.
function routedGain(n:ProbeNode|undefined,p:ReturnType<typeof audioProbe>,sec:number){
 if(!n||n.ended||!n.chain().includes(p.out)||n.opens[0]>sec||(n.stops.length&&n.stops.at(-1)!<=sec))return 0;
 return n.chain().filter(g=>g.typeOf==='gain').reduce((v,g)=>v*g.gain.at(sec),1);
}
const gainFor=(p:ReturnType<typeof audioProbe>,name:string,t:number)=>p.loops().filter(n=>n.file===pathFor(name)).reduce((a,n)=>a+routedGain(n,p,t),0);

describe('M4 independent • persisted audio intent survives live phase and stale decoder boundaries',()=>{
 it('a real muted, separately volume-adjusted phase-two save restores the boss score without replaying combat cues or losing volume on pause/unmute',async()=>{
  const raw=earnMutedPhaseSave(),q=game(raw),p=audioProbe(),io=new InputController(new EventTarget() as Window);
  const sound=new Soundscape(p.scene);
  try{
   const settings=q.campaign.state.settings,boss=q.sim.enemies.find(e=>e.boss)!;expect(q.sim.snapshot.bossTransition).toBeUndefined();expect(boss.phase).toBe(2);
   expect(settings).toMatchObject({muted:true,musicVolume:65,effectsVolume:0});sound.configure(settings);sound.setScore('boss',boss.phase>=2);
   const reopenPulses=[];
   for(let n=0;n<20;n++){p.advance(n/60);q.sim.update(1/60,io.sample());const ev=q.sim.drainEvents();reopenPulses.push(...ev.filter(e=>e.type==='sound'&&e.kind==='oath-phase-impact'));sound.consume(ev,settings,q.sim.player);sound.update(1/60,false);}
   expect(reopenPulses).toEqual([]);expect(gainFor(p,'boss',.31)).toBe(0);expect(q.db.get(SAVE_KEY)).toBe(raw);
   q.campaign.setSettings({muted:false});const enabled=q.campaign.state.settings;sound.configure(enabled);p.advance(1);sound.update(1/60,false);
   expect(await settleAudio(()=>p.decoded.includes(pathFor('boss')))).toBe(true);await turn();sound.update(1/60,false);
   p.advance(2);sound.update(1/60,false);expect(gainFor(p,'boss',2)).toBeGreaterThan(.02);
   const scoreStarts=p.loops().filter(n=>n.file===pathFor('boss')).length;
   const bossTrack=p.loops().find(n=>n.file===pathFor('boss'))!;
   expect(bossTrack.chain().find(n=>n.typeOf==='filter')!.frequency.at(2)).toBeGreaterThan(8000); // re-opened phase 2, no defeat roar replay
   expect(p.voices().filter(n=>n.file?.includes('/sfx/'))).toHaveLength(0);
   p.advance(2.01);sound.update(0,true);p.advance(2.40);expect(gainFor(p,'boss',2.4)).toBeLessThan(.001);
   // During menu pause the human changes the music slider. Returning should not revive the old volume.
   q.campaign.setSettings({musicVolume:0});sound.configure(q.campaign.state.settings);p.advance(3);sound.update(1/60,false);p.advance(3.8);sound.update(1/60,false);
   expect(gainFor(p,'boss',3.8)).toBeLessThan(.001);
   q.campaign.setSettings({musicVolume:65});sound.configure(q.campaign.state.settings);await turn();p.advance(4.6);sound.update(1/60,false);p.advance(5.4);sound.update(1/60,false);
   expect(gainFor(p,'boss',5.4)).toBeGreaterThan(.02);
   expect(q.campaign.state.settings).toMatchObject({muted:false,musicVolume:65,effectsVolume:0});expect(p.loops().filter(n=>n.file===pathFor('boss')).length).toBeLessThanOrEqual(scoreStarts+2);
  }finally{io.dispose();q.sim.dispose();sound.destroy();p.cleanup();}
 });
 it('a late decoder from the old room cannot overwrite a newer score, and no resolved buffer can wake audio after hard-stop',async()=>{
  const p=audioProbe();let sound:Soundscape|undefined;
  try{
   p.block(pathFor('town'));p.block(pathFor('boss'));sound=new Soundscape(p.scene);sound.configure(baseSettings);sound.setScore('town');sound.update(1/60,false);
   expect(await settleAudio(()=>p.fetches.includes(pathFor('town')))).toBe(true);
   p.advance(.22);sound.setScore('boss',true);sound.update(1/60,false);expect(await settleAudio(()=>p.fetches.includes(pathFor('boss')))).toBe(true);
   p.unblock(pathFor('boss'));expect(await settleAudio(()=>p.decoded.includes(pathFor('boss')))).toBe(true);await turn();sound.update(1/60,false);
   p.advance(1);sound.update(1/60,false);expect(gainFor(p,'boss',1)).toBeGreaterThan(.02);
   p.unblock(pathFor('town'));expect(await settleAudio(()=>p.decoded.includes(pathFor('town')))).toBe(true);await turn();p.advance(1.70);sound.update(1/60,false);
   expect(gainFor(p,'town',1.7)).toBe(0);expect(gainFor(p,'boss',1.7)).toBeGreaterThan(.02);
   p.block(pathFor('ending'));sound.setScore('ending');sound.update(1/60,false);expect(await settleAudio(()=>p.fetches.includes(pathFor('ending')))).toBe(true);
   sound.destroy();p.unblock(pathFor('ending'));await turn();await turn();p.advance(3);
   expect(gainFor(p,'boss',3)).toBe(0);expect(gainFor(p,'town',3)).toBe(0);expect(gainFor(p,'ending',3)).toBe(0);
  }finally{p.unblock(pathFor('town'));p.unblock(pathFor('boss'));p.unblock(pathFor('ending'));sound?.destroy();p.cleanup();}
 });
});
