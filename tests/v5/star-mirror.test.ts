import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import type {CombatEvent} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>cleanup.splice(0).forEach(dispose=>dispose()));

function fight({focus=false,elementalist=false,spawn=[[725,445]]}:{focus?:boolean;elementalist?:boolean;spawn?:number[][]}={}){
 const c=Campaign.newGame('mage','standard',null);
 if(focus){
  c.state.level=28;c.currentBook().points=24;
  expect(c.learn('mage_adv_1')&&c.equipSkill('mage_adv_1',0)).toBe(true);
 }
 if(elementalist)expect(c.switchProfession('elementalist')).toBe(true);
 const sim=new CombatSystem({width:1530,seed:73,player:c.getLoadout(),difficulty:'standard',spawn:{x:470,y:445},
  enemies:spawn.map(([x,y],i)=>({id:'foe'+i,pack:0,x,y,authoredMoves:true,
   definition:{...content.enemies.ashbone,hp:19000,speed:0,poise:12000,block:0,moves:[]}}))});
 const input=new InputController(new EventTarget() as Window);
 cleanup.push(()=>{input.dispose();sim.dispose();});
 const events:CombatEvent[]=[];
 function play(frames:number,key?:string){
  if(key){input.setKey(key,true);input.setKey(key,false);}
  for(let i=0;i<frames;i++){
   sim.update(1/60,input.sample());
   events.push(...sim.drainEvents());
  }
 }
 const mirror=()=>sim.snapshot.zones.find(z=>z.kind==='star-mirror');
 const hits=(id:string)=>events.filter(e=>e.moveId===id&&e.type==='hit');
 return {play,input,sim,events,mirror,hits};
}

it('fires from the fixed mirror twice, then trades the empty lens for two close fire bursts',()=>{
 const {play,input,mirror,hits,events}=fight({spawn:[[720,445],[1050,445]]});
 play(60,'KeyY');
 const lens=mirror()!;
 expect(lens.mirrorLights).toBe(2);
 input.setKey('KeyA',true);play(21);input.setKey('KeyA',false);
 input.setKey('KeyD',true);play(4);input.setKey('KeyD',false);
 for(let i=0;i<3;i++)play(27,'KeyJ');
 const bolts=events.filter(e=>e.type==='projectile'&&e.moveId==='mirror-star'&&e.phase==='release');
 expect(bolts.map(e=>[e.x,e.y])).toEqual([[lens.x,lens.y],[lens.x,lens.y]]);
 expect(hits('mirror-star').map(e=>e.targetId)).toEqual(['foe0','foe0']);
 expect(mirror()?.mirrorLights).toBe(0);
 play(82,'KeyU');
 expect(mirror()).toBeUndefined();
 expect(hits('mirror-kiln').map(e=>e.targetId)).toEqual(['foe0','foe0']);
 expect(hits('mirror-kiln').every(e=>e.data?.secondary===true)).toBe(true);
 expect(hits('mirror-kiln')[1].time-hits('mirror-kiln')[0].time).toBeGreaterThan(.29);
 play(54,'KeyI');
 expect(hits('mirror-snow')).toHaveLength(0);
});

it('ice creates lingering snowfall that catches a late arrival off the direct line of fire',()=>{
 const {play,hits,sim}=fight({spawn:[[981,516]]});
 play(61,'KeyY');play(41,'KeyI');
 expect(hits('mirror-snow')).toHaveLength(0);
 sim.enemies[0].x=686;
 play(88);
 expect(hits('mirror-snow').length).toBeGreaterThanOrEqual(2);
 expect(sim.enemies[0].statuses.slow).toBeGreaterThan(0);
});

it('lightning follows the new caster lane and fires only once for a chain',()=>{
 const {play,input,hits,events}=fight({spawn:[[1051,369],[1051,494]]});
 play(58,'KeyY');input.setKey('KeyW',true);play(24);input.setKey('KeyW',false);
 play(81,'KeyO');
 const mark=events.find(e=>e.kind==='mirror-ray'&&e.phase==='mark')!;
 expect(mark.targetY).toBeLessThan(mark.y!-40);
 expect(hits('mirror-ray').map(e=>e.targetId)).toEqual(['foe0']);
});

it('a star flurry folds one lens, drawing flankers towards it before contact',()=>{
 const {play,mirror,hits,sim}=fight({focus:true,spawn:[[715,445],[769,516]]});
 play(53,'KeyY');
 const lens=mirror()!;
 play(39,'KeyU');
 expect(hits('mirror-well')).toHaveLength(0);
 expect(sim.enemies[1].y).toBeLessThan(496);
 play(62);
 expect(hits('mirror-well').some(e=>e.targetId==='foe1')).toBe(true);
 expect(sim.enemies[1].y).toBeGreaterThanOrEqual(lens.y);
});

it('a canceled cast and an expired lens never shoot; an elementalist cannot summon the mage mirror',()=>{
 const mage=fight(),caster=fight({elementalist:true});
 mage.play(3,'KeyY');
 const enemy=mage.sim.enemies[0];
 mage.sim.hit(mage.sim.player,{attacker:enemy,move:'swing',amount:25,poise:50,dir:-1,element:'physical',heavy:true});
 mage.play(80);
 expect(mage.mirror()).toBeUndefined();
 const expired=fight();
 expired.play(490,'KeyY');expired.play(32,'KeyJ');expired.play(69,'KeyU');
 expect(expired.events.some(e=>e.moveId?.startsWith('mirror-'))).toBe(false);
 caster.play(45,'KeyY');caster.play(31,'KeyJ');
 expect(caster.events.some(e=>e.kind==='star-mirror'||e.moveId==='mirror-star')).toBe(false);
 expect(caster.events.some(e=>e.kind==='frost-gate')).toBe(true);
});
