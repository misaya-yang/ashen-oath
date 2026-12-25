import {describe,expect,it} from 'vitest';
import {arena} from '../v6/m7-resonance-cases';
import type {GearSetId} from '../../src/data/gearConfig';

type Fight=ReturnType<typeof arena>;
const names:GearSetId[]=['hearth','vigil','gale','reliquary','astral','breaker'];
function mix(g:Fight,lead:GearSetId,echo:GearSetId){
  g.s.applyLoadout({...g.book,setCounts:{[lead]:3,[echo]:2}});
}
function proc(g:Fight){
  return g.events.filter(e=>e.type==='action'&&e.phase==='resonance');
}
function heavy(g:Fight){
  g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);
}

describe('合契 · 实际出招与回响',()=>{
  for(const lead of names)it.each(names.filter(set=>lead!==set))(lead+' 起手，%s 回响',echo=>{
    const wizard=lead==='astral';
    const g=arena(lead,3,{job:wizard?'elementalist':'swordsman',regen:0,crit:1,
      targets:[{x:wizard?575:469,elite:true,poise:8},{x:wizard?637:497,y:454}]});
    try{
      mix(g,lead,echo);
      const p=g.s.player;
      p.stamina=58;
      // Give the prayer a real, longer active clock and a still longer
      // awakening to rule out resetting the ultimate by accident.
      const clock=g.book.skillDefinitions.find(s=>s.kind==='active'&&!s.ultimate&&!g.book.equipped.includes(s.id))??
        g.book.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate)[1];
      const ult=g.book.skillDefinitions.find(s=>s.ultimate)!;
      p.cooldowns[clock.id]=14;p.cooldowns[ult.id]=23;
      switch(lead){
        case 'hearth':heavy(g);break;
        case 'vigil':g.tap('KeyK');g.swingOnPlayer();break;
        case 'gale':g.tap('ShiftLeft');g.swingOnPlayer();break;
        case 'reliquary':g.tap('KeyJ');break;
        case 'astral':g.tap('KeyJ');g.step(20);g.tap('KeyJ');break;
        case 'breaker':g.tap('KeyU');break;
      }
      g.until(()=>proc(g).length>0,100);
      expect(proc(g)[0].data).toMatchObject({lead,resonance:echo});
      expect(g.s.snapshot.statusBadges?.some(b=>b.kind==='set'&&b.remaining!>3)).toBe(true);
      const pending=g.s.checkpoint().resonance?.pending[0];
      expect(pending).toMatchObject({lead,kind:echo});
      if(echo==='vigil')expect(p.statuses.ward).toBeCloseTo(.04*p.maxHp);
      // A fully charged heavy already earns its own half-second refund.
      if(echo==='reliquary')expect(p.cooldowns[ult.id]-p.cooldowns[clock.id]).toBeCloseTo(lead==='hearth'?11.5:11,1);
      g.step(204);
      const hits=g.events.filter(e=>e.type==='hit');
      switch(echo){
        case 'hearth':
          expect(g.events.filter(e=>e.type==='zone'&&e.moveId==='set-hearth-trail')).toHaveLength(6);
          expect(hits.some(e=>e.moveId==='set-hearth-trail')).toBe(true);break;
        case 'vigil':
          expect(g.events.filter(e=>e.type==='zone'&&e.moveId==='set-vigil-wave')).toHaveLength(1);
          expect(p.statuses.ward).toBe(0);break;
        case 'gale':
          expect(g.events.filter(e=>e.moveId==='set-gale-echo'&&e.phase==='refund').map(e=>e.amount)).toEqual([8]);break;
        case 'reliquary':
          expect(g.events.some(e=>e.type==='heal'&&e.moveId==='set-reliquary')).toBe(false);break;
        case 'astral':
          expect(hits.filter(e=>e.moveId==='set-astral-bolt').map(e=>e.targetId)).toEqual(['foe1']);break;
        case 'breaker':
          expect(hits.filter(e=>e.moveId==='set-breaker-echo')).toHaveLength(1);break;
      }
      expect(proc(g)).toHaveLength(1);
    }finally{g.close();}
  });

  it('精准闪避在来敌脚下生火，读档接续后四段，换装不能继承旧火或绕过共用冷却',()=>{
    const g=arena('gale',3,{targets:[{x:456,boss:true}]});
    try{
      mix(g,'gale','hearth');
      g.tap('ShiftLeft');g.swingOnPlayer();
      const pulses=()=>g.events.filter(e=>e.type==='zone'&&e.moveId==='set-hearth-trail');
      g.until(()=>pulses().length===2);
      const cp=g.s.checkpoint();expect(cp.resonance?.pending[0].x).toBe(456);
      g.s.restore(structuredClone(cp));g.step(142);
      expect(pulses().map(e=>e.data?.beat)).toEqual([1,2,3,4,5,6]);
      expect(proc(g)).toHaveLength(1);
      g.s.restore(structuredClone(cp));mix(g,'vigil','hearth');
      expect(g.s.checkpoint().resonance).toBeUndefined();
      g.tap(g.s.player.x>g.s.enemies[0].x?'KeyA':'KeyD');
      g.tap('KeyK');g.swingOnPlayer();g.step(36);
      expect(g.events.some(e=>e.type==='parry')).toBe(true);
      expect(proc(g)).toHaveLength(1);
      expect(pulses()).toHaveLength(6);
      g.s.applyLoadout({...g.book,setCounts:{hearth:4}});
      g.s.restore(structuredClone(cp));
      expect(g.s.checkpoint().resonance).toBeUndefined();
    }finally{g.close();}
  });

  it('双二件加散装仍回能，不会多领第三件的合契',()=>{
    const g=arena('hearth',2,{targets:[{x:475,boss:true}],regen:0});
    try{
      g.s.applyLoadout({...g.book,setCounts:{hearth:2,astral:2,gale:1}});
      g.tap('KeyU');g.step(34);g.tap('KeyJ');g.until(()=>g.s.player.statuses.pairPulse>0);
      g.step(42);heavy(g);g.step(110);
      expect(g.events.some(e=>e.type==='hit'&&e.moveId==='sword_crescent')).toBe(true);
      expect(proc(g)).toHaveLength(0);
    }finally{g.close();}
  });
});
