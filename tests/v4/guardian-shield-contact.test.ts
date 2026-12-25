import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {PROFESSIONS,professionLoadout} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {normalContactCue,shieldFoley} from '../../src/game/audio/CombatVoices';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {meleeContact} from '../../src/game/combat/collision';
import type {CombatEvent} from '../../src/shared/types';

function training(job:'guardian'|'swordsman'='guardian',near=true,withThrow=false){
  const base=Campaign.create('swordsman','standard',null).getLoadout();
  const player=job==='guardian'?professionLoadout(base,job,withThrow?['guardian_boomerang',null,null,null,null]:undefined):base;
  const sim=new CombatSystem({player,width:1600,difficulty:'standard',spawn:{x:400,y:448},
    enemies:[{id:'target',x:near?467:1000,y:448,pack:0,
      definition:{...content.enemies.ashbone,hp:50000,poise:50000,speed:0,moves:[]}}]});
  const win=new EventTarget() as Window;let t=0;Object.defineProperty(win,'performance',{value:{now:()=>t}});
  const input=new InputController(win),events:CombatEvent[]=[];
  const step=(count=1)=>{for(let i=0;i<count;i++){t+=1000/60;sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
  const tap=(key:string)=>{input.setKey(key,true);step();input.setKey(key,false);step();};
  return {sim,events,input,step,tap,dispose:()=>{input.dispose();sim.dispose();}};
}
const normals=(events:CombatEvent[])=>events.filter(e=>e.actorId==='player'&&e.moveId?.includes('_normal_'));

describe('Guardian physical identity',()=>{
  it('actually pushes, body-checks, lifts and drops with separate impact witnesses, no blade or Sword Qi',()=>{
    const g=training(),s=training('swordsman');
    try{
      for(let i=0;i<4;i++){g.tap('KeyJ');g.step(14);}
      g.step(32);
      const starts=normals(g.events).filter(e=>e.phase==='start');
      const strikes=normals(g.events).filter(e=>e.phase==='strike');
      const hits=normals(g.events).filter(e=>e.type==='hit');
      const ordered=['drive','brace','lift','drop'];
      expect(starts.map(e=>e.moveId)).toEqual([1,2,3,4].map(n=>'guardian_normal_'+n));
      expect(strikes.map(e=>[e.shieldStroke,e.kind,e.element])).toEqual(ordered.map(k=>[k,'shield-'+k,'physical']));
      expect(hits.map(e=>[e.shieldStroke,e.data?.impact,e.element])).toEqual([
        ['drive','tap','physical'],['brace','tap','physical'],['lift','launch','physical'],['drop','slam','physical'],
      ]);
      expect(hits.map(e=>Math.round(e.z!))).toEqual([55,69,65,112]);
      expect(hits.every(e=>e.bladeSweep===undefined&&e.amount!>0)).toBe(true);
      expect(new Set(hits.map(e=>JSON.stringify(normalContactCue(e)))).size).toBe(4);
      expect(new Set(strikes.map(e=>JSON.stringify(shieldFoley(e)))).size).toBe(4);
      expect(g.sim.player.statuses.swordQi??0).toBe(0);
      s.tap('KeyJ');s.step(15);
      expect(s.events.some(e=>e.type==='hit'&&e.element==='sword'&&!e.shieldStroke)).toBe(true);
      expect(s.sim.player.statuses.swordQi).toBe(1);
    }finally{g.dispose();s.dispose();}
  });

  it('respects the real plate width, moving front and elevation from either side',()=>{
    const g=training();
    try{
      const foe=g.sim.enemies[0],p=g.sim.player,[drive,brace,lift,drop]=PROFESSIONS.guardian.chain;
      const hit=(m:typeof drive)=>meleeContact(m,1,foe,p,p,0,1);
      foe.y=p.y+32;
      expect(hit(drive)).toBeNull();
      expect(hit(brace)).not.toBeNull(); // this is the wider, planted beat
      foe.y=p.y;foe.z=107;
      expect(hit(drive)).toBeNull();
      expect(hit(lift)?.z).toBeGreaterThanOrEqual(107);
      expect(hit(drop)?.z).toBeGreaterThanOrEqual(107);
      foe.x=p.x-(foe.x-p.x);
      expect(hit(lift)).toBeNull();
      expect(meleeContact(lift,-1,foe,p,p,0,1)?.x).toBeLessThan(p.x);
    }finally{g.dispose();}
  });

  it('does not fake contact on whiff or keep the armor profile while the thrown shield is away',()=>{
    const miss=training('guardian',false),g=training('guardian',true,true);
    try{
      miss.tap('KeyJ');miss.step(30);
      expect(normals(miss.events).some(e=>e.phase==='strike'&&e.shieldStroke==='drive')).toBe(true);
      expect(normals(miss.events).some(e=>e.type==='hit')).toBe(false);
      g.tap('KeyU');g.step(21);
      expect(g.sim.player.statuses.shieldAway).toBe(1);
      // The short punch needs point-blank distance rather than the full plate reach.
      g.sim.enemies[0].x=g.sim.player.x+32;
      g.tap('KeyJ');g.step(19);
      const hit=normals(g.events).find(e=>e.type==='hit');
      expect(hit).toMatchObject({moveId:'guardian_normal_1',shieldStroke:'fist',element:'physical',data:{impact:'tap'}});
      expect(normalContactCue(hit!)).not.toEqual(normalContactCue({...hit!,shieldStroke:'drive'}));
    }finally{miss.dispose();g.dispose();}
  });
});
