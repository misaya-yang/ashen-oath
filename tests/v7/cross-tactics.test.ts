import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {crossings,type Crossing} from '../../src/data/crossings';
import {Campaign} from '../../src/domain/Campaign';
import {crossingChief} from '../../src/game/ai/crossingChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {contains} from '../../src/game/vfx/forecastFootprint';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

function duel(site:Crossing,difficulty:Difficulty,clears:number,range:number,only?:'pressure'|'outreach'|'guard'){
  const c=Campaign.newGame('swordsman',difficulty,null);
  c.state.level=26;
  for(let i=1;i<=site.chapter;++i)c.state.quests['q'+i]='complete';
  c.state.clears[site.parent]=1;
  if(clears)c.state.clears[site.id]=clears;
  expect(c.travelTown(site.town)).toBe(true);
  expect(c.enterDungeon(site.id,difficulty)).toBe(true);
  const run=c.state.run!;
  run.events.frontierRisk=true;
  const def=crossingChief(site,run)!;
  // Isolate the trigger, keeping its full geometry, vulnerability and timing.
  // Other tests below exercise the unfiltered graph for each phase-two rite.
  if(only==='guard'){
    const cut=content.bosses.rootwarden.graph!.moves.find(m=>m.id==='chop_triple')!;
    def.graph={...def.graph!,moves:[{...cut,cooldown:1.22,phases:[1,2]}]};
  }else if(only)def.graph={...def.graph!,moves:def.graph!.moves.filter(m=>m.reacts===only)};
  return new CombatSystem({difficulty,width:1580,seed:7,player:c.getLoadout(),spawn:{x:925-range,y:445},
    enemies:[{definition:def,id:'chief/chief',x:925,y:445,pack:0,chief:true,authoredMoves:true}]});
}

function brokenRite(site:Crossing,difficulty:Difficulty,clears:number,answer:'walk'|'hold'|'jump'|'break'){
  const sim=duel(site,difficulty,clears,312),boss=sim.enemies[0],p=sim.player;
  try{
    // A single large blow starts the real phase gate, as in crossChief.test.
    sim.hit(boss,{attacker:p,move:'sword_heavy',dir:1,amount:boss.maxHp*2,poise:0,element:'sword'});
    const events:CombatEvent[]=[];
    let lock:{x:number;y:number}|undefined,replied=false;
    for(let n=0;n<360;n++){
      const input={...EMPTY_INPUT},snap=sim.snapshot;
      const z=snap.zones.find(z=>z.sourceMove?.endsWith('-rite-warrant'));
      if(z&&!z.active){
        if(!lock){
          lock={x:z.x,y:z.y};
          const warning=forecasts(snap).find(f=>f.id==='zone:'+z.id)!;
          expect(warning.due).toBeGreaterThan(.88);
          expect(contains(warning.shape.edge,p)).toBe(true);
          expect(contains(warning.shape.edge,{x:p.x+98,y:p.y})).toBe(clears===1);
          expect(contains(warning.shape.edge,{x:p.x,y:p.y+68})).toBe(clears===2);
        }
        expect({x:z.x,y:z.y}).toEqual(lock);
        if(answer==='walk'){
          if(clears===1)input.y=1;else input.x=-1;
        }else if(answer==='jump'&&z.delay<.27&&!replied){
          input.jump=true;replied=true;
        }else if(answer==='break'&&!replied){
          sim.hit(boss,{attacker:p,move:'sword_heavy',dir:1,amount:1,poise:boss.maxPoise*4,element:'sword'});
          replied=true;
        }
      }
      sim.update(1/60,input);
      const tick=sim.drainEvents();events.push(...tick);
      if(tick.some(e=>e.phase==='windup'&&e.kind!=='ritual'&&e.actorId===boss.uid))break;
    }
    expect(events.some(e=>e.kind==='ritual'&&e.phase==='windup')).toBe(true);
    const hit=events.filter(e=>e.type==='hit'&&e.moveId?.endsWith('-rite-warrant')&&e.targetId===p.uid);
    if(difficulty!=='challenge'||!clears){expect(lock).toBeUndefined();expect(hit).toHaveLength(0);return;}
    expect(lock).toBeDefined();
    expect(hit).toHaveLength(answer==='hold'?1:0);
    expect(events.filter(e=>e.kind==='ash-seal'&&e.text?.startsWith('余印封烬'))).toHaveLength(answer==='hold'?1:0);
    if(answer==='hold')expect(p.statuses.ashSeal).toBeGreaterThan(0);
    if(answer==='break')expect(events.some(e=>e.kind==='boss-collapse')).toBe(true);
  }finally{sim.dispose();}
}

it.each(crossings)('$name · 只在挑战复刷破局失败后收印，两次回访的安全方向不同',site=>{
  brokenRite(site,'standard',1,'hold');
  brokenRite(site,'challenge',0,'hold');
  for(const clears of [1,2]){
    brokenRite(site,'challenge',clears,'hold');
    brokenRite(site,'challenge',clears,'walk');
    brokenRite(site,'challenge',clears,'jump');
    brokenRite(site,'challenge',clears,'break');
  }
});

it.each(crossings)('$name · 连击触发有前摇的反打，一次追令不会连出多次反打',site=>{
  for(const clears of [1,2]){
    const s=duel(site,'challenge',clears,78,'pressure');
    try{
      let hits=0,swings=0;
      for(let i=0;i<380;i++){
        const tap=i%14===0;
        s.update(1/60,site.slug==='keel'?{...EMPTY_INPUT,heavy:tap,heavyPressed:tap}:{...EMPTY_INPUT,light:tap,lightPressed:tap});
        for(const e of s.drainEvents()){
          if(e.type==='hit'&&e.targetId===s.enemies[0].uid)hits++;
          if(e.phase==='windup'&&e.moveId?.endsWith('-pressure')){
            expect(hits).toBeGreaterThanOrEqual(3);
            expect(e.duration).toBeGreaterThan(.6);
            swings++;
          }
        }
      }
      expect(swings).toBe(1);
    }finally{s.dispose();}
  }
});

it.each(crossings)('$name · 观察主动拉距才追击，初次远征和标准复刷不增加追招',site=>{
  const play=(difficulty:Difficulty,clears:number,direction:number)=>{
    const s=duel(site,difficulty,clears,344,'outreach');
    try{
      for(let i=0;i<315;i++){
        s.update(1/60,{...EMPTY_INPUT,x:direction});
        const event=s.drainEvents().find(e=>e.phase==='windup'&&e.moveId?.endsWith('-outreach'));
        if(event){
          expect(event.time).toBeGreaterThan(.55);
          expect(event.duration).toBeGreaterThanOrEqual(.6);
          const old=s.enemies[0].target;
          s.update(1/60,{...EMPTY_INPUT,y:1});
          expect(s.enemies[0].target).toEqual(old);
          return true;
        }
      }
      return false;
    }finally{s.dispose();}
  };
  expect(play('challenge',1,-1)).toBe(true);
  expect(play('challenge',2,-1)).toBe(true);
  expect(play('challenge',1,1)).toBe(false);
  expect(play('challenge',0,-1)).toBe(false);
  expect(play('standard',1,-1)).toBe(false);
});

it('两次真招架在第一处脚印留下追令，招架硬直保留，侧移可脱身',()=>{
  for(const step of [false,true]){
    const s=duel(crossings[0],'challenge',1,88,'guard'),b=s.enemies[0];
    try{
      let parries=0;
      let first:{x:number;y:number}|undefined;
      let seal=false;
      const events:CombatEvent[]=[];
      for(let i=0;i<360;i++){
        const a=b.action;
        s.update(1/60,{...EMPTY_INPUT,parry:parries<2&&a?.phase==='startup'&&a.startup-a.elapsed<=.08,y:seal&&step?1:0});
        const frame=s.drainEvents();events.push(...frame);
        if(frame.some(e=>e.type==='parry')){
          expect(b.stagger).toBeGreaterThan(.4);
          if(++parries===1)first={x:s.player.x,y:s.player.y};
        }
        const mark=s.snapshot.zones.find(z=>z.sourceMove?.endsWith('-guard-warrant'));
        if(mark){
          expect(parries).toBe(2);
          expect({x:mark.x,y:mark.y}).toEqual(first);
          seal=true;
          if(mark.active)break;
        }
      }
      expect(seal).toBe(true);
      expect(events.some(e=>e.type==='hit'&&e.targetId===s.player.uid&&e.moveId?.endsWith('-guard-warrant'))).toBe(!step);
    }finally{s.dispose();}
  }
});

it('成功跳过复刷钟摆不受尾拍伤害，保留原本的完整破绽',()=>{
  const site=crossings.find(d=>d.slug==='pendulum')!,s=duel(site,'challenge',1,305);
  try{
    const b=s.enemies[0],p=s.player;
    s.hit(b,{attacker:p,move:'sword_heavy',dir:1,amount:b.maxHp,poise:0,element:'sword'});
    let jumped=false;
    const events:CombatEvent[]=[];
    for(let t=0;t<300;t++){
      const jump=!jumped&&s.snapshot.zones.some(z=>z.kind==='ritual-line'&&z.delay<.25);
      if(jump)jumped=true;
      s.update(1/60,{...EMPTY_INPUT,jump});events.push(...s.drainEvents());
      if(b.statuses.bossCollapse>0)break;
    }
    expect(jumped).toBe(true);
    expect(p.hp).toBe(p.maxHp);
    expect(b.statuses.bossCollapse).toBeGreaterThan(4);
    expect(events.filter(e=>e.kind==='ritual-break')).toHaveLength(1);
    expect(events.some(e=>e.moveId?.endsWith('-warrant'))).toBe(false);
  }finally{s.dispose();}
});
