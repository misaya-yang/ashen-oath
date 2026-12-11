import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {districtFoes} from '../../src/data/districtRoster';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {closeFollowArt} from '../../src/data/auxiliaryArts';

function trace(targetX:number,guard=false,retreat=false){
 const campaign=Campaign.create('swordsman','standard',null);
 const body=districtFoes.flag_buckler;
 const sim=new CombatSystem({player:campaign.getLoadout(),width:1400,difficulty:'standard',spawn:{x:360,y:445},enemies:[
   {id:'foil',x:targetX,y:445,pack:0,authoredMoves:true,definition:{...(guard?body:content.enemies.ashbone),hp:3600,poise:3600,speed:0,moves:[]}}
 ]});
 const input=new InputController(new EventTarget() as Window);
 const records:{tick:number;e:ReturnType<typeof sim.drainEvents>[number]}[]=[];
 const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);};
 try{
  for(let tick=0;tick<100;tick++){
   if(tick===0)tap('Digit3');
   if(tick===2&&retreat) input.setKey('KeyA',true);
   if(tick>=12&&tick<=30&&tick%2===0&&!retreat)tap('KeyJ');
     sim.update(1/60,input.sample());
   records.push(...sim.drainEvents().map(e=>({tick,e})));
  }
  return {hit:records.find(({e})=>e.type==='hit'&&e.moveId===closeFollowArt),
    next:records.find(({e})=>e.phase==='start'&&e.moveId==='ground_1')?.tick,
    actions:records.filter(({e})=>e.actorId==='player'&&e.phase==='start').map(({e})=>e.moveId),
    detached:records.filter(({e})=>e.moveId===closeFollowArt&&(e.type==='projectile'||e.type==='zone')),
    hpLost:3600-sim.enemies[0].hp};
 }finally{input.dispose();sim.dispose();}
}

it('only real open contact earns quicker J follow-through; an intact shield is not a confirm',()=>{
 const open=trace(435),blocked=trace(435,true),miss=trace(780);
 expect(open.hit?.e.data?.blocked).toBe(false);
 expect((open.hit?.e.amount??0)).toBeGreaterThan(0);
 expect(blocked.hit?.e.data?.blocked).toBe(true);
 expect(miss.hit).toBeUndefined();
 expect(open.next).toBeLessThan(blocked.next!);
 expect(open.next).toBeLessThan(miss.next!);
 expect(blocked.next!).toBeGreaterThanOrEqual(miss.next!);
});

it('cast and retreat from a remote target buys no damage',()=>{
 const far=trace(730,false,true);
 expect(far.actions).toEqual([closeFollowArt]);
 expect(far.hpLost).toBe(0);
 expect(far.detached).toEqual([]);
});
