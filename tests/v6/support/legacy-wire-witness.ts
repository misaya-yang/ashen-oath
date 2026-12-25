import {Campaign} from '../../../src/domain/Campaign';
import {content} from '../../../src/data/content';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import type {Effects} from '../../../src/game/combat/Effects';
import {EMPTY_INPUT,type CombatEvent} from '../../../src/shared/types';
import {vi} from 'vitest';
import {Soundscape} from '../../../src/game/audio/Soundscape';
type Noise=readonly [from:number,to:number,duration:number,gain:number,q?:number,pan?:number];
type Note=readonly [from:number,to:number,duration:number,gain:number,w?:OscillatorType,delay?:number];
const snap=5685;
export function wireTrial(lane:'exact'|'margin'|'high'|'edge'|'no-frost'|'early'|'late',settings={effects:false,reducedFlash:true,reducedShake:true,muted:false}){
 const book=Campaign.newGame('mage','standard',null).getLoadout();
 const model=content.enemies.ashbone, mob=(id:string,x:number)=>({id,definition:{...model,hp:2100,poise:4500,speed:0,moves:[]},pack:0,x,y:445});
 const s=new CombatSystem({player:book,difficulty:'standard',seed:19,width:1740,spawn:{x:400,y:445},enemies:[mob('conductor',520),mob('relay',640),mob('spare',777),{...mob('bow',1290),definition:{...content.enemies.cinderbow,hp:1500,speed:0,moves:[]}}]});
 const all:{t:number;e:CombatEvent}[]=[],frames:{pre:{id:number;x:number;y:number;z:number}[];post:{id:number;x:number;y:number;z:number}[]}[]=[];
 const fx=(s as unknown as {fx:Effects}).fx;
 const sound=new Soundscape({} as never),audio=sound as unknown as {ready():boolean;rustle(...v:Noise):void;note(...v:Note):void};
 const ready=vi.spyOn(audio,'ready').mockReturnValue(true),noise=vi.spyOn(audio,'rustle').mockImplementation(()=>{}),note=vi.spyOn(audio,'note').mockImplementation(()=>{});
 const heard=new Map<number,{noise:Noise[];note:Note[]}>(),feet:Array<readonly[number,number]>=[];
 let t2=-1,shotAt=-1,paid=0,cd=0;
 try{
 // Place a normal previously launched Cinderbow arrow at a controlled location
 // relative to the second *real* arc. All flight/collision/third-beat
 // opportunity costs run through the same Effects instance as live enemies.
 for(let t=0;t<140;t++){
  if(t===22&&lane!=='no-frost'){s.hit(s.enemies[0],{attacker:s.player,move:'rime_bolt',amount:1,poise:0,dir:1,element:'ice',slow:.4});}
  if(shotAt===t){
    const a=[...all].reverse().find(v=>v.e.kind==='chain'&&v.e.phase==='arc')!.e,u=lane==='edge'?.035:.5;
    const arrow={x:a.x!+(a.targetX!-a.x!)*u+2,y:a.y!+(a.targetY!-a.y!)*u+(lane==='margin'?1.7:0),z:a.z!+(Number(a.data?.targetZ)-a.z!)*u+(lane==='high'?54:0)};
    fx.shoot({kind:'enemy-bolt',origin:arrow,face:-1,speed:120,range:510,radius:9,hit:{attacker:s.enemies[3],move:'cinderbow-0',amount:18,poise:2,element:'sword',dir:-1}});
  }
  const pre=s.snapshot.projectiles.map(b=>({...b}));const m=s.player.mana;
  s.update(1/60,{...EMPTY_INPUT,skill:t===25?2:null});const e=s.drainEvents();
  if(t===25){paid=m-s.player.mana;cd=s.player.cooldowns.spark_chain;}
  const post=s.snapshot.projectiles.map(b=>({...b}));frames.push({pre,post});feet.push([s.player.x,s.player.y]);all.push(...e.map(e=>({t,e})));
  const real=e.find(e=>e.moveId==='spark_chain'&&e.phase==='arc');
  if(real&&real.targetId==='relay'){t2=t;if(lane!=='early')shotAt=t+(lane==='late'?14:1);}
  if(real&&real.targetId==='conductor'&&lane==='early'&&shotAt<0)shotAt=t+1;
  noise.mockClear();note.mockClear();sound.consume(e,settings,s.player);if(noise.mock.calls.length||note.mock.calls.length)heard.set(t,{noise:noise.mock.calls.slice(),note:note.mock.calls.slice()});
 }
 return {t2,paid,cd,feet,heard,ready:ready.mock.calls.length,events:all,steps:frames,arcs:all.filter(v=>v.e.phase==='arc'),cut:all.filter(v=>v.e.kind==='frost-relay-arrow'),snaps:[...heard].flatMap(([t,v])=>v.noise.filter(n=>n[0]===snap).map(n=>[t,n] as const))};
 }finally{s.dispose();sound.destroy();}
}
