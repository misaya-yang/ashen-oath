import {expect,it} from 'vitest';
import {nightHunts} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty,type InputFrame} from '../../src/shared/types';

function duel(army:number,difficulty:Difficulty,x=450,huntOnly=false){
  const site=nightHunts.find(s=>s.army===army&&s.rank===7)!;
  const player=Campaign.newGame('swordsman',difficulty,null).getLoadout();
  player.stats.maxHp=1900;
  player.assistJob='paladin';
  const definition=nightChief(site,{difficulty,entryLevel:site.level,events:{}});
  if(huntOnly)definition.graph={...definition.graph!,moves:definition.graph!.moves.filter(m=>m.id.endsWith('-hunt'))};
  return new CombatSystem({player,width:1650,difficulty,seed:7,spawn:{x,y:445},
    enemies:[{id:'chief',x:830,y:445,pack:0,chief:true,definition}]});
}

// Watch the committed shapes. No skill, attack, invulnerability or enemy
// position is injected to solve these counters.
function answer(army:number,second:boolean,sim:CombatSystem):InputFrame{
  const input={...EMPTY_INPUT},a=sim.enemies[0].action,p=sim.player;
  if(a?.kind!=='ritual')return input;
  const step=(x:number,y=445)=>{
    input.x=Math.abs(p.x-x)>5?Math.sign(x-p.x):0;
    input.y=Math.abs(p.y-y)>5?Math.sign(y-p.y):0;
  };
  const zones=sim.snapshot.zones.filter(z=>z.sourceMove===a.id&&!z.active);
  const goal=zones.find(z=>z.safe);
  const alarm=zones.find(z=>!z.safe);
  const lead=a.phase==='startup';
  const due=(when:number)=>!!alarm&&alarm.delay<=when&&alarm.delay>when-1/60;
  if(!second){
    switch(army){
      case 0: if(lead)step(699);else if(goal)step(goal.x,goal.y);else step(838,349);break;
      case 1: step(450,lead?352:445);break;
      case 2: step(450,lead?358:445);input.jump=!lead&&due(.26);break;
      case 3: step(542);break;
      case 4: step(450,lead?355:445);break;
      case 5: if(lead)step(574);else step(410,358);break;
    }
  }else{
    switch(army){
      case 0: if(goal)step(goal.x,goal.y);else step(760);break;
      case 1: step(lead?740:alarm?.kind==='ritual-circle'?588:759);break;
      case 2: step(633);if(!lead&&due(.09)){input.dodge=true;input.x=1;}break;
      case 3: if(goal)step(goal.x,goal.y);else step(626);break;
      case 4: step(625);input.jump=!lead&&due(.26);break;
      case 5: if(lead)step(620);else if(alarm?.kind==='ritual-circle')step(787);else step(787,349);break;
    }
  }
  return input;
}

it.each([
  [0,'嗅血三扑','百爪焚径','引火烧巢'],
  [1,'送丧回音','逆奏丧钟','三响倒卷'],
  [2,'掠舷沉钩','断锚牵潮','锚链崩断'],
  [3,'三羽钉雪','回旗雪阵','夺回雪旗'],
  [4,'裂砧溅火','倾炉淬心','两浪叠冲'],
  [5,'横竖封名','夺名绝笔','墨迹全空'],
] as const)('army %i: defeat %s and %s with movement alone', (army,edict,rite,victory)=>{
  for(const second of [false,true]){
    const sim=duel(army,second?'challenge':'standard',army===0&&!second?550:450);
    const boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      if(second)boss.hp=Math.floor(boss.maxHp*.51);
      for(let i=0;i<440;i++){
        sim.update(1/60,answer(army,second,sim));
        log.push(...sim.drainEvents());
        if(boss.statuses.opening>0||sim.player.hp<sim.player.maxHp)break;
      }
      const cast=log.find(e=>e.actorId==='chief'&&e.phase==='windup')!;
      expect(cast.text).toBe(second?rite:edict);
      expect(log.some(e=>e.kind==='night-pulse'&&e.data?.beat===1)).toBe(true);
      expect(sim.player.hp).toBe(sim.player.maxHp);
      expect(log.some(e=>e.type==='hit')).toBe(false);
      expect(log.filter(e=>e.kind===(second?'ritual-break':'ritual-opening'))).toHaveLength(1);
      if(second){
        expect(log.find(e=>e.kind==='ritual-break')!.text).toContain(victory);
        expect(boss.statuses.bossCollapse).toBeGreaterThan(4);
      }else{
        expect(boss.statuses.bossCollapse||0).toBe(0);
        expect(boss.statuses.opening).toBeCloseTo(1.1);
      }
      for(let i=0;i<12;i++)sim.update(1/60,EMPTY_INPUT);
      expect(sim.snapshot.zones.some(z=>z.sourceMove===cast.moveId)).toBe(false);
      expect(boss.action).toBeNull();
    }finally{sim.dispose();}
  }
});

it('the captain responds to the player closing after the anchor tell, rather than firing the same volley',()=>{
  for(const close of [false,true]){
    const sim=duel(2,'standard',450,true),log:CombatEvent[]=[];
    try{
      for(let i=0;i<200;i++){
        sim.update(1/60,{...EMPTY_INPUT,x:close&&log.length&&sim.player.x<741?1:0,running:close});
        log.push(...sim.drainEvents().filter(e=>e.actorId==='chief'&&e.phase==='windup'));
        if(log.length>=2)break;
      }
      expect(log[0].kind).toBe('slam');
      expect(log[1].kind).toBe(close?'melee':'bolt');
    }finally{sim.dispose();}
  }
});

it('emptying poise during the edict grants a short opening without the ritual reward',()=>{
  const sim=duel(0,'challenge',764),boss=sim.enemies[0];
  try{
    boss.poise=1;
    const log:CombatEvent[]=[];
    let struck=false;
    for(let tick=0;tick<90;tick++){
      const attack=!struck&&boss.action?.kind==='ritual';
      sim.update(1/60,{...EMPTY_INPUT,light:attack,lightPressed:attack});
      log.push(...sim.drainEvents());
      if(attack)struck=true;
      if(boss.statuses.bossCollapse>0)break;
    }
    expect(log.some(e=>e.type==='hit'&&e.moveId==='ground_1')).toBe(true);
    expect(log.some(e=>e.kind==='ritual-break')).toBe(false);
    expect(boss.statuses.bossCollapse).toBeCloseTo(1.67);
  }finally{sim.dispose();}
});

it('three lunges move the wolf and take separate fixed readings when a runner doubles back',()=>{
  const sim=duel(0,'standard',550),boss=sim.enemies[0];
  try{
    const samples=new Map<number,number>(),events:CombatEvent[]=[];
    const start=boss.x;
    let travel=0;
    for(let i=0;i<230;i++){
      // Leave the first footprint only when it lights up, then reverse
      // immediately at the second warning.
      sim.update(1/60,{...EMPTY_INPUT,x:samples.size===0?0:samples.size>=2?-1:1});
      travel=Math.max(travel,Math.abs(start-boss.x));
      events.push(...sim.drainEvents());
      for(const z of sim.snapshot.zones){
        if(z.kind!=='ritual-circle'||z.active)continue;
        if(samples.has(z.id))expect(z.x).toBe(samples.get(z.id));
        else samples.set(z.id,z.x);
      }
      if(events.filter(e=>e.kind==='night-pulse').length===3)break;
    }
    const [first,second,third]=[...samples.values()];
    expect(second-first).toBeGreaterThan(150);
    expect(second-third).toBeGreaterThan(100);
    expect(travel).toBeGreaterThan(160);
    expect(events.filter(e=>e.kind==='night-pulse').map(e=>e.data?.beat)).toEqual([1,2,3]);
  }finally{sim.dispose();}
});

it('a hidden opponent cannot suppress the rally, and the rally cannot locate them',()=>{
  for(const army of [0,1,2,3,4,5]){
    const sim=duel(army,'challenge'),boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      boss.hp=Math.floor(boss.maxHp*.52);
      sim.player.statuses.stealth=2.55;
      for(let i=0;i<180;i++){
        sim.update(1/60,{...EMPTY_INPUT,x:-1});
        log.push(...sim.drainEvents());
        if(log.some(e=>e.kind==='ritual-hint'&&e.moveId?.endsWith('-rite')))break;
      }
      expect(sim.player.statuses.stealth).toBeGreaterThan(0);
      expect(sim.player.x).toBeLessThan(400);
      expect(log.filter(e=>e.type==='phase')).toHaveLength(1);
      expect(log.filter(e=>e.kind==='ritual-hint'&&e.moveId?.endsWith('-rite'))).toHaveLength(1);
      expect(boss.target).toEqual({x:830,y:445});
      expect(boss.action?.phase).toBe('startup');
    }finally{sim.dispose();}
  }
});

it('the close guard can be parried on the gold cue, while eating it seals leech and never grants a break',()=>{
  for(const army of [0,1,2,3,4,5])for(const defend of [false,true]){
    const sim=duel(army,'challenge',764),boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      boss.hp=Math.floor(boss.maxHp*.52);
      let cue=false,activeTicks=0;
      for(let tick=0;tick<230;tick++){
        const check=sim.snapshot.zones.find(z=>z.color==='#ffdf8a'&&!z.active);
        const parry=!!check&&check.delay<.095&&!cue;
        if(parry)cue=true;
        sim.update(1/60,{...EMPTY_INPUT,parry:defend&&parry});
        log.push(...sim.drainEvents());
        // Time the attack from its native windup instead of counting the prior cinematic.
        if(activeTicks||log.some(e=>e.actorId===boss.uid&&e.phase==='windup'))activeTicks++;
        if(activeTicks>=56)break;
      }
      expect(cue).toBe(true);
      expect(log.filter(e=>e.kind==='night-reflect')).toHaveLength(1);
      expect(log.filter(e=>e.type==='parry')).toHaveLength(defend?1:0);
      expect(log.some(e=>e.kind==='ritual-break')).toBe(false);
      expect(sim.player.hp===sim.player.maxHp).toBe(defend);
      expect(sim.player.statuses.ashSeal>0).toBe(!defend);
      if(defend)expect(sim.snapshot.zones.some(z=>z.owner==='chief')).toBe(false);
    }finally{sim.dispose();}
  }
});

it('enter on the bell: only a fresh close strike earns the break, not a buffered swing, assist or late jab',()=>{
  for(const timing of ['early','assist','response','late']){
    const sim=duel(1,'challenge'),boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      boss.hp=Math.floor(boss.maxHp*.52);
      let played=false;
      for(let tick=0;tick<230;tick++){
        const a=boss.action;
        const since=a?.kind==='ritual'?a.elapsed-a.startup:-10;
        const fire=!played&&since>(timing==='early'?-.05:timing==='late'?.7:.16);
        if(fire)played=true;
        if(fire&&timing==='assist')expect(sim.triggerAssist()).toBe(true);
        const light=fire&&timing!=='assist';
        sim.update(1/60,{...EMPTY_INPUT,x:a?.kind==='ritual'&&sim.player.x<758?1:0,light,lightPressed:light});
        log.push(...sim.drainEvents());
        if(since>.97||boss.statuses.bossCollapse>0)break;
      }
      const release=log.find(e=>e.actorId==='chief'&&e.phase==='strike')!;
      const contact=log.find(e=>e.type==='hit'&&e.targetId==='chief')!;
      expect(contact.moveId,timing).toBe(timing==='assist'?'assist-paladin':'ground_1');
      expect(contact.time).toBeGreaterThan(release.time);
      expect(contact.amount).toBeGreaterThan(0);
      expect(log.filter(e=>e.kind==='ritual-break'),timing).toHaveLength(timing==='response'?1:0);
    }finally{sim.dispose();}
  }
});

it('missing an order invites a range read; only a connecting weapon earns a second pursuit',()=>{
  for(const army of [0,1,2,3,4,5])for(const defend of [false,true]){
    const sim=duel(army,'challenge',620),boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      for(let i=0;i<315;i++){
        const a=boss.action;
        const incoming=a?.id.endsWith(':chase')&&a.phase==='active'&&boss.x-sim.player.x<168;
        const swing=a?.id.endsWith(':retort')&&a.phase==='startup'&&a.startup-a.elapsed<.1;
        sim.update(1/60,{...EMPTY_INPUT,parry:defend&&!!(incoming||swing)});
        log.push(...sim.drainEvents());
      }
      const reply=log.find(e=>e.phase==='windup'&&/:(chase|retort)$/.test(e.moveId??''))!;
      const impact=log.find(e=>e.moveId===reply.moveId&&e.type===(defend?'parry':'hit'))!;
      expect(impact.time-reply.time).toBeGreaterThanOrEqual(reply.duration!-1e-6);
      const drive=log.filter(e=>e.moveId?.endsWith(':drive')&&e.phase==='windup');
      expect(drive).toHaveLength(defend?0:1);
      if(!defend)expect(drive[0].time).toBeGreaterThan(impact.time);
    }finally{sim.dispose();}
  }
});

it('after a close call a player can roll through the guard and strike the exposed back',()=>{
  for(const army of [0,1,2,3,4,5]){
    const sim=duel(army,'challenge',764),boss=sim.enemies[0],log:CombatEvent[]=[];
    try{
      boss.hp=Math.floor(boss.maxHp*.52);
      const initial=boss.x;let ritualTicks=0;
      for(let i=0;i<240;i++){
        const input={...EMPTY_INPUT},a=boss.action;
        if(a?.kind==='ritual'){
          const dx=boss.x+64-sim.player.x;
          input.x=a.elapsed<.59?1:Math.abs(dx)>5?Math.sign(dx):0;
          input.running=true;
          input.dodge=a.elapsed>.47&&a.elapsed<.49;
          if(a.elapsed-a.startup>.09&&sim.player.x-boss.x<94){
            input.x=-1;
            input.light=input.lightPressed=ritualTicks%12===0;
          }
          ritualTicks++;
        }
        sim.update(1/60,input);
        log.push(...sim.drainEvents());
        if(boss.statuses.bossCollapse>0)break;
      }
      expect(sim.player.x).toBeGreaterThan(initial);
      expect(sim.player.hp).toBe(sim.player.maxHp);
      expect(log.filter(e=>e.type==='hit'&&e.targetId==='chief')).toHaveLength(1);
      expect(log.filter(e=>e.kind==='ritual-break')).toHaveLength(1);
      expect(boss.statuses.bossCollapse).toBeGreaterThan(4);
    }finally{sim.dispose();}
  }
});
