import {readFileSync} from 'node:fs';
import {Campaign} from '../../../src/domain/Campaign';
import {chosenBoons} from '../../../src/data/vaultBoons';
import {SAVE_KEY} from '../../../src/save/storage';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import {InputController} from '../../../src/game/combat/bindings';
import type {CombatEvent} from '../../../src/shared/types';
type Program='blade'|'hound'|'bell'|'frost'|'guard'|'wound';
type Tape={frame:number;liveBossPhase?:number;phaseStage?:'draw'|'break'|'return';events:CombatEvent[];listener:{x:number;y:number;z:number;classId:'swordsman'|'mage'}};
function rawFor(program:Program){
 const n=(program==='blade'||program==='hound')?'../../v2/fixtures/first-rootcourt-path-entry.raw.json':
  program==='guard'||program==='wound'?'../../v2/fixtures/vestry-first-mage-double-cut.raw.json':
  '../../../design/playtest/v6/M3/'+(program==='bell'?'bellsaint':'frostking')+'-earned.json';
 return readFileSync(new URL(n,import.meta.url),'utf8');
}
function inputAt(program:Program,f:number,sequence:Map<number,string[]>){
 if(program==='hound')return f<62?['KeyD']:f===175?['Space']:f>=221&&f<223?['KeyA']:f===226?['KeyJ']:[];
 if(program==='blade')return f>=15&&f<153&&(f-15)%23<3?['KeyJ']:f>=174&&f<183?['MouseHeavy']:[];
 if(program==='guard'||program==='wound'){
  if(f<41)return ['KeyD'];if(program==='wound')return [];
  return f>=52&&f<63?['KeyW']:f>=104&&f<108?['KeyS']:f===109?['KeyK']:f===116?['KeyJ']:[];
 }
 return sequence.get(f);
}
const stock=new Map<Program,Tape[]>();
export function campaignTape(program:Program):Tape[]{
 const cached=stock.get(program);if(cached)return cached;
 const raw=rawFor(program),save=new Map([[SAVE_KEY,raw]]),c=Campaign.load({getItem:k=>save.get(k)??null,setItem:(k,v)=>{save.set(k,v);}})!;
 const run=c.state.run!,room=c.currentRoom()!,battle=c.roomBattle()!;
 const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,
  player:c.getLoadout(),boons:chosenBoons(run),enemies:battle.enemies,width:room.width??1280,
  difficulty:run.difficulty??c.state.difficulty,spawn:{x:176,y:445},waves:room.waves,seed:c.state.runCounter+17,
  wavePacks:battle.wavePacks,announceOpeningPack:battle.announceOpeningPack});
 const cp=c.checkpoint();if(cp)sim.restore(cp);
 const io=new InputController(new EventTarget() as Window),held=new Set<string>();const tape:Tape[]=[];
 const schedules=JSON.parse(readFileSync(new URL('../../../design/playtest/v6/M3/baseline-prep.json',import.meta.url),'utf8')) as
  {scenarios:{id:string;keyChanges:[number,string[]][];crossing:{tick:number}}[]};
 const s=schedules.scenarios.find(z=>z.id===(program==='bell'?'bellsaint':'frostking'));
 const seq=new Map(s?.keyChanges??[]);if(s)seq.set(s.crossing.tick+1,[]);
 try{
  for(let i=0;i<250;i++){
   const next=inputAt(program,i,seq);
   if(next){for(const k of held)if(!next.includes(k)){io.setKey(k,false);held.delete(k);}
    for(const k of next)if(!held.has(k)){io.setKey(k,true);held.add(k);}}
   sim.update(1/60,io.sample());const p=sim.player;
   const snap=sim.snapshot;
   tape.push({frame:i,liveBossPhase:snap.enemies.find(e=>e.boss&&!e.dead)?.phase,phaseStage:snap.bossTransition?.stage,events:structuredClone(sim.drainEvents()),listener:{x:p.x,y:p.y,z:p.z,classId:c.state.classId}});
  }
 }finally{io.dispose();sim.dispose();}
 if(save.get(SAVE_KEY)!==raw)throw Error('audio replay must leave the original cold save unchanged');
 stock.set(program,tape);return tape;
}
