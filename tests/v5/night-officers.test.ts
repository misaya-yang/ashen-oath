import {expect,it} from 'vitest';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type ClassId,type ProfessionId} from '../../src/shared/types';

type Job=ClassId|ProfessionId;
const party:Job[]=['swordsman','mage','guardian','paladin','assassin','priest','elementalist'];
function fight(site:NightHunt,job:Job){
  const hero=job==='mage'||job==='elementalist'?'mage':'swordsman';
  const campaign=Campaign.create(hero,'challenge',null);
  if(job!=='swordsman'&&job!=='mage')campaign.switchProfession(job);
  const definition=nightChief(site,{difficulty:'challenge',entryLevel:site.level,events:{}});
  return new CombatSystem({player:campaign.getLoadout(),width:1650,difficulty:'challenge',seed:7,spawn:{x:450,y:445},
    enemies:[{id:'chief',x:830,y:445,pack:0,chief:true,definition}]});
}

// Deliberate player inputs based on the visible marks, not writes to boss
// state or fake hits. Negative times are seconds after the opening blow.
function operator(code:number,sim:CombatSystem,tick:number){
 const f={...EMPTY_INPUT},p=sim.player,boss=sim.enemies[0],a=boss.action;
 if(!a?.id.endsWith('-officer'))return f;
 const zones=sim.snapshot.zones.filter(z=>z.sourceMove===a.id&&z.delay>0);
 const plate=zones.find(z=>z.kind==='ritual-safe');
 const post=sim.enemies.find(e=>e.statuses.anchor&&!e.dead);
 const go=(x:number,y:number)=>{f.x=Math.abs(x-p.x)>5?Math.sign(x-p.x):0;f.y=Math.abs(y-p.y)>5?Math.sign(y-p.y):0;};
 const t=a.startup-a.elapsed;
 const edge=(q:number)=>t<q&&t>=q-1/60;
 const strike=()=>{f.light=f.lightPressed=tick%12===0;};
 const enter=()=>{if(plate)go(plate.x,plate.y)};
 const chop=()=>{if(post){go(post.x-63,post.y);if(!f.y){strike();if(f.lightPressed)f.x=Math.sign(post.x-p.x);}}};
 switch(code){
 case 0:case 5:case 10:case 11:case 13:case 15:case 21:case 22:case 31:case 33:case 41:case 54:enter();break;
 case 1:case 35:case 51:if(post)chop();else enter();break;
 case 2:if(t>.62)enter();else f.y=-1;break;
 case 3:f.x=1;f.dodge=edge(.105); if(t>.105)f.x=0;break;
 case 4:f.jump=edge(.24);if(t<0)enter();break;
 case 6:if(t>0)f.x=1;else enter();break;
 case 12:f.jump=edge(.24);break;
 case 14:f.jump=edge(.13);break;
 case 16:if(t>0)f.y=1;else f.parry=edge(-.93);break;
 case 20:case 43:if(post)chop();else f.x=code===20?-1:1;break;
 case 23:case 42:f.x=1;break;
 case 24:if(t>0)enter();else f.jump=edge(-.67);break;
 case 25:if(t>0)f.y=1;else chop();break;
 case 26:if(t>0)f.y=1;else if(edge(-.83)){f.x=1;f.dodge=true;}break;
 case 30:f.jump=edge(.22);if(t<0)enter();break;
 case 32:enter();if(!plate)go(595,445);f.parry=edge(.09);break;
 case 34:if(t>0)go(450,526);else if(t>-.79)go(577,441);else enter();break;
 case 36:if(t>0)go(450,521);else{go(boss.x-62,boss.y);if(!f.y)strike();}break;
 case 40:if(t<.72)enter();break;
 case 44:f.jump=edge(.24);f.parry=edge(-.95);break;
 case 45:if(t>0)enter();else f.x=-1;break;
 case 46:if(t>0)f.y=1;else enter();break;
 case 50:if(t>0)go(450,515);else enter();break;
 case 52:if(t>0)f.x=1;else if(t>-.8)f.x=-1;else f.jump=edge(-1.47);break;
 case 53:if(t>0)go(532,512);else chop();break;
 case 55:enter();if(!f.x)strike();break;
 case 56:f.parry=edge(.09);break;
 }
 return f;
}

it.each(nightHunts.filter(s=>s.rank<7))('$captain punishes waiting and rewards its own answer with a short opening for all seven fighters',site=>{
  const code=site.army*10+site.rank,id=site.id+'-officer';
  for(const job of [null,...party]){
    const sim=fight(site,job??'swordsman'),boss=sim.enemies[0],events:CombatEvent[]=[];
    try{
      const hp=sim.player.hp;
      for(let tick=0;tick<325;tick++){
        sim.update(1/60,job?operator(code,sim,tick):EMPTY_INPUT);
        const batch=sim.drainEvents();
        events.push(...batch);
        if(batch.some(e=>e.kind==='ritual-opening')||sim.player.hp<hp)break;
      }
      const first=events.find(e=>e.actorId===boss.uid&&e.phase==='windup')!;
      const hint=events.find(e=>e.kind==='ritual-hint'&&e.moveId===id);
      const openings=events.filter(e=>e.actorId===boss.uid&&e.moveId===id&&e.phase==='opening');
      expect(first.moveId).toBe(id);
      expect(hint?.text?.length).toBeGreaterThan(4);
      expect(events.some(e=>e.type==='zone'&&e.moveId===id&&e.phase==='mark')).toBe(true);
      if(!job){
        const strike=events.find(e=>e.type==='hit'&&e.targetId===sim.player.uid&&e.moveId===id)!;
        expect(strike.time-first.time).toBeGreaterThanOrEqual(first.duration!-1e-6);
        expect(openings).toHaveLength(0);
        continue;
      }
      expect(sim.player.hp,job).toBe(hp);
      expect(openings,job).toHaveLength(1);
      expect(boss.stagger).toBeGreaterThan(1);
      expect(boss.statuses.bossCollapse||0).toBe(0);
      expect(sim.enemies.some(e=>e.statuses.anchor&&!e.dead)).toBe(false);
      if([16,32,44,56].includes(code)){
        const flash=events.filter(e=>e.type==='sound'&&e.kind==='night-reflect');
        expect(flash).toHaveLength(1);
        const parry=events.find(e=>e.type==='parry')!;
        expect(parry.time-flash[0].time).toBeGreaterThan(.11);
        expect(parry.time-flash[0].time).toBeLessThan(.19);
      }
      // Let the real status clock wind down. No phase-one solution may
      // grant the 4.5 second execution or leave a delayed hazard running.
      for(let frame=0;frame<116;frame++){
        sim.update(1/60,EMPTY_INPUT);
        expect(sim.drainEvents().some(e=>e.type==='hit'&&e.moveId===id&&e.targetId===sim.player.uid)).toBe(false);
      }
      expect(boss.statuses.opening||0).toBe(0);
    }finally{sim.dispose();}
  }
});

it('escaping across a single lane avoids the fire cart without earning the jump-and-sidestep opening',()=>{
  const sim=fight(nightHunts.find(s=>s.army===0&&s.rank===4)!,'swordsman');
  try{
    const hp=sim.player.hp,events:CombatEvent[]=[];
    for(let frame=0;frame<155;frame++){
      sim.update(1/60,{...EMPTY_INPUT,y:1});
      events.push(...sim.drainEvents());
    }
    expect(events.some(e=>e.type==='zone'&&e.phase==='pulse')).toBe(true);
    expect(events.some(e=>e.kind==='ritual-opening')).toBe(false);
    expect(sim.player.hp).toBe(hp);
  }finally{sim.dispose();}
});

it('phasing while the straw effigy is alive dismisses the doll and cancels its delayed ignition',()=>{
  const sim=fight(nightHunts.find(s=>s.army===0&&s.rank===1)!,'swordsman');
  try{
    const boss=sim.enemies[0],hp=sim.player.hp;
    for(let frame=0;frame<30;frame++)sim.update(1/60,EMPTY_INPUT);
    const doll=sim.enemies.find(e=>e.statuses.anchor&&!e.dead)!;
    expect(doll.name).toBe('替身草偶');
    sim.hit(boss,{attacker:sim.player,move:'sword_heavy',amount:12000,poise:12,dir:1,element:'sword'});
    for(let frame=0;frame<95;frame++)sim.update(1/60,EMPTY_INPUT);
    expect(boss.phase).toBe(2);
    expect(doll.dead).toBe(true);
    expect(sim.snapshot.zones.some(z=>z.sourceMove?.endsWith('-officer'))).toBe(false);
    expect(sim.player.hp).toBe(hp);
  }finally{sim.dispose();}
});
