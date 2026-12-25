import {expect,it} from 'vitest';
import {content,type BossDefinition} from '../../src/data/content';
import {marchingChief} from '../../src/data/regionalEncounters';
import {nightChief} from '../../src/game/ai/nightChief';
import {nightHunts} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

// Isolate the chapter's lane counter. Nothing forces the cast, the clock,
// damage, the player's defenses, or the position after an action starts.
function duel(key:string){
  const boss=marchingChief(content.bosses[key],'standard',0,true);
  const definition:BossDefinition={...boss,graph:{...boss.graph!,
    moves:boss.graph!.moves.filter(m=>m.reacts==='dug-in')}};
  const campaign=Campaign.newGame('swordsman','standard',null);
  campaign.state.level=Object.values(content.dungeons).find(d=>!d.side&&d.boss===key)!.level;
  return new CombatSystem({width:1400,seed:9,difficulty:'standard',player:campaign.getLoadout(),
    spawn:{x:610,y:445},enemies:[{definition,id:'chief',x:690,y:445,pack:0,chief:true}]});
}

it.each(['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless'])(
  '%s has a marked and avoidable lane punishment, with no health drain before contact',key=>{
    const s=duel(key),p=s.player,b=s.enemies[0],events:CombatEvent[]=[];
    try{
      if(key==='rootwarden'){
        for(let n=0;n<270;n++)s.update(1/60,EMPTY_INPUT);
        expect(b.action).toBeNull();
        s.hit(b,{attacker:p,move:'oath',dir:1,element:'physical',amount:b.maxHp,poise:0});
      }
      for(let n=0;n<500&&p.hp===p.maxHp;n++){
        expect(p.statuses.ashSeal||0).toBe(0);
        s.update(1/60,EMPTY_INPUT);
        events.push(...s.drainEvents());
      }
      const windup=events.find(e=>e.phase==='windup'&&e.actorId===b.uid)!;
      const strike=events.find(e=>e.phase==='strike'&&e.actorId===b.uid)!;
      const impact=events.find(e=>e.type==='hit'&&e.targetId===p.uid)!;
      expect(windup?.duration).toBeGreaterThan(.5);
      expect(strike.time-windup.time).toBeGreaterThanOrEqual(windup.duration!-1e-6);
      expect(impact.time).toBeGreaterThanOrEqual(strike.time);
      expect(p.hp).toBeLessThan(p.maxHp);
      expect(p.hp).toBeGreaterThan(p.maxHp*.7);
      expect(p.statuses.ashSeal).toBeGreaterThan(3.9);
      expect(events.some(e=>e.type==='message'&&e.kind==='ash-seal')).toBe(true);
    }finally{s.dispose();}
  },
);

it('leaving a lane clears the read, and moving after the mark escapes the planted sword',()=>{
  const s=duel('ringless'),p=s.player,b=s.enemies[0];
  try{
    // Dribble between lanes across the time that normally starts the attack.
    for(let n=0;n<310;n++){
      s.update(1/60,{...EMPTY_INPUT,y:n%84<42?-1:1});
      expect(b.action).toBeNull();
    }
    for(let n=0;n<110&&!b.action;n++)s.update(1/60,EMPTY_INPUT);
    const at=s.drainEvents().find(e=>e.phase==='windup'&&e.actorId===b.uid)!;
    expect(at?.kind).toBe('slam');
    const toward=p.y<445?1:-1;
    for(let n=0;n<60;n++)s.update(1/60,{...EMPTY_INPUT,y:toward});
    const strike=s.drainEvents().find(e=>e.phase==='strike'&&e.actorId===b.uid)!;
    expect([strike.targetX,strike.targetY]).toEqual([at.targetX,at.targetY]);
    expect(p.hp).toBe(p.maxHp);
    expect(p.statuses.ashSeal||0).toBe(0);
  }finally{s.dispose();}
});

it('catching the beast on the gold shoulder cancels the follow-up and prevents the seal',()=>{
  const s=duel('sunbeast'),p=s.player,b=s.enemies[0],events:CombatEvent[]=[];
  try{
    for(let n=0;n<390;n++){
      const a=b.action;
      s.update(1/60,{...EMPTY_INPUT,parry:!!a&&a.phase==='startup'&&a.startup-a.elapsed<.08});
      events.push(...s.drainEvents());
    }
    expect(events.filter(e=>e.type==='parry')).toHaveLength(1);
    expect(events.filter(e=>e.phase==='windup'&&e.actorId===b.uid)).toHaveLength(1);
    expect(p.hp).toBe(p.maxHp);
    expect(p.statuses.ashSeal||0).toBe(0);
  }finally{s.dispose();}
});


it('two timed parries earn both ripostes before a challenge order lands at the old clash point',()=>{
  for(const stepOff of [false,true]){
    const site=nightHunts.find(h=>h.rank===7&&h.army===5)!;
    const chief=nightChief(site,{entryLevel:site.level,difficulty:'challenge',events:{musterBalanceV6:true}});
    const definition:BossDefinition={...chief,graph:{...chief.graph!,
      moves:chief.graph!.moves.filter(m=>m.id.endsWith('-close'))}};
    const c=Campaign.newGame('swordsman','challenge',null);c.state.level=site.level;
    const s=new CombatSystem({width:1400,seed:9,difficulty:'challenge',player:c.getLoadout(),
      spawn:{x:610,y:445},enemies:[{definition,id:'chief',x:690,y:445,pack:0,chief:true}]});
    try{
      const b=s.enemies[0],p=s.player,events:CombatEvent[]=[];
      b.phase=2;
      let catches=0;
      for(let n=0;n<440;n++){
        const a=b.action;
        s.update(1/60,{...EMPTY_INPUT,parry:catches<2&&!!a&&a.phase==='startup'&&a.startup-a.elapsed<.09,
          y:catches===2&&stepOff?1:0});
        const batch=s.drainEvents();events.push(...batch);
        catches+=batch.filter(e=>e.type==='parry').length;
        if(batch.some(e=>e.moveId==='marshal-counterseal'&&e.phase==='pulse'))break;
      }
      expect(catches).toBe(2);
      const mark=events.find(e=>e.moveId==='marshal-counterseal'&&e.phase==='mark')!;
      const pulse=events.find(e=>e.moveId==='marshal-counterseal'&&e.phase==='pulse')!;
      expect(pulse.time-mark.time).toBeGreaterThan(1);
      expect([pulse.x,pulse.y]).toEqual([mark.x,mark.y]);
      expect(p.hp<p.maxHp).toBe(!stepOff);
      expect(p.statuses.ashSeal>0).toBe(!stepOff);
    }finally{s.dispose();}
  }
});

it('the late duel echo stays on the second impact, so leaving the lane during its warning saves HP and avoids sealing',()=>{
 for(const move of [false,true]){
  const s=duel('ringless'),p=s.player,events:CombatEvent[]=[];
  try{
   let mark:CombatEvent|undefined;
   for(let i=0;i<640;i++){
    s.update(1/60,mark&&move?{...EMPTY_INPUT,y:1}:EMPTY_INPUT);
    const batch=s.drainEvents();
    events.push(...batch);
    mark??=batch.find(e=>e.moveId==='ringless-echo'&&e.phase==='mark');
    if(batch.some(e=>e.moveId==='ringless-echo'&&e.phase==='pulse'))break;
   }
   expect(mark).toBeDefined();
   const hits=events.filter(e=>e.type==='hit'&&e.targetId===p.uid&&e.moveId!=='ringless-echo');
   expect(hits.length).toBeGreaterThanOrEqual(2);
   const pulse=events.find(e=>e.moveId==='ringless-echo'&&e.phase==='pulse')!;
   expect(pulse.time-mark!.time).toBeGreaterThan(1);
   expect([pulse.x,pulse.y]).toEqual([mark!.x,mark!.y]);
   expect(events.some(e=>e.type==='hit'&&e.moveId==='ringless-echo')).toBe(!move);
   expect(p.statuses.ashSeal>4.9).toBe(!move);
  }finally{s.dispose();}
 }
});
