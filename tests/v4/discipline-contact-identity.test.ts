import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {PROFESSIONS,professionLoadout,type ProfessionId} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {professionContactFrames} from '../../src/game/animation/skillVaultArt';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

function rehearsal(job:ProfessionId|'mage',foes:readonly [number,number][]){
  const campaign=Campaign.create(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
  const base=campaign.getLoadout(),book=job==='mage'?base:professionLoadout(base,job);
  const sim=new CombatSystem({player:book,width:1500,difficulty:'standard',spawn:{x:400,y:447},enemies:
    foes.map(([x,y],i)=>({id:'target'+i,x,y,pack:0,authoredMoves:true,definition:{...content.enemies.ashbone,hp:15000,poise:15000,speed:0,moves:[],block:0}}))});
  const clock=new EventTarget() as Window;let ticks=0;Object.defineProperty(clock,'performance',{value:{now:()=>ticks*1000/60}});
  const input=new InputController(clock),events:CombatEvent[]=[];
  const step=(n:number)=>{for(let i=0;i<n;i++,ticks++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
  const tap=(key:string)=>{input.setKey(key,true);step(1);input.setKey(key,false);step(1);};
  return {sim,events,input,step,tap,move:(id:string)=>events.filter(e=>e.actorId==='player'&&e.moveId===id),dispose:()=>{input.dispose();sim.dispose();}};
}

it('hits with the normal’s original holy steel, knife, and chain head; same note is not the same motion',()=>{
  const measured=[];
  for(const job of ['paladin','assassin','priest'] as const){
    const r=rehearsal(job,[[462,447]]);
    try{
      const id=PROFESSIONS[job].chain[0].id,art=professionContactFrames(id)!;
      r.tap('KeyJ');r.step(39);
      const strike=r.move(id).find(e=>e.phase==='strike')!,hit=r.move(id).find(e=>e.type==='hit')!;
      expect(hit,job).toBeDefined();
      expect(strike.element).toBe(job==='priest'?'physical':'sword');
      expect(hit.z).toBeGreaterThan(25);
      expect(hit.z).toBeLessThanOrEqual(99);
      expect(hit.x).toBeGreaterThan(439);
      measured.push([Math.round(art.head.tipZ),Math.round(art.head.tipX),Math.round(hit.z!)].join('/'));
    }finally{r.dispose();}
  }
  expect(new Set(measured).size).toBe(3);
  for(const [job,gap] of [['priest',107],['paladin',114]] as const){
    const r=rehearsal(job,[[400+gap,447]]);
    try{
      if(job==='priest')r.input.setKey('KeyD',true);
      r.tap('KeyJ');r.step(28);
      if(job==='priest')r.input.setKey('KeyD',false);
      expect(r.move(job+'_normal_1').some(e=>e.type==='hit'),job).toBe(true);
      expect(r.sim.player.x-400).toBeGreaterThan(23);
    }finally{r.dispose();}
  }
});

it('Elementalist’s seed leaves its own socket, blossoms on second nearby bodies, and never substitutes the starter bolt',()=>{
  const e=rehearsal('elementalist',[[570,447],[574,475]]),m=rehearsal('mage',[[570,447],[574,475]]);
  try{
    for(const r of [e,m]){r.tap('KeyJ');r.step(50);}
    const seed=e.move('elementalist_normal_1'),bolt=m.move('mage_spark');
    const release=(rows:CombatEvent[])=>rows.find(e=>e.type==='projectile'&&e.phase==='release')!;
    expect(release(seed)).toMatchObject({kind:'orb',element:'fire'});
    expect(release(bolt)).toMatchObject({kind:'bolt',element:'fire'});
    const a=release(seed),b=release(bolt);
    expect(Math.hypot(a.x!-b.x!,a.z!-b.z!)).toBeGreaterThan(16);
    expect(seed.filter(e=>e.type==='hit'&&!e.data?.secondary).map(e=>e.targetId)).toEqual(['target0','target1']);
    expect(bolt.filter(e=>e.type==='hit'&&!e.data?.secondary).map(e=>e.targetId)).toEqual(['target0']);
    expect(seed.some(e=>e.type==='zone'&&e.kind==='burst')).toBe(true);
  }finally{e.dispose();m.dispose();}
});

it('U is a far holy pillar, an earned single shadow echo, or a low swept shield front—not three copies',()=>{
  const paladin=rehearsal('paladin',[[650,447]]),near=rehearsal('assassin',[[477,447]]),
    miss=rehearsal('assassin',[[650,447]]),guard=rehearsal('guardian',[[478,447],[610,447],[622,530]]);
  try{
    for(const r of [paladin,near,miss,guard]){r.tap('KeyU');r.step(75);}
    const zones=(r:typeof near,id:string)=>r.move(id).filter(e=>e.type==='zone'&&e.phase==='mark');
    expect(zones(paladin,'paladin_rise').map(e=>e.kind)).toEqual(['pillar']);
    expect(zones(near,'assassin_rise').map(e=>e.kind)).toEqual(['shadow-pinline']);
    expect(near.move('assassin_rise').filter(e=>e.type==='hit').map(e=>[e.targetId,e.data?.secondary])).toEqual([
      ['target0',false],['target0',true],
    ]);
    expect(zones(miss,'assassin_rise')).toHaveLength(0);
    expect(zones(guard,'guardian_crush').map(e=>e.kind)).toEqual(['shield-pressure']);
    const targets=guard.move('guardian_crush').filter(e=>e.type==='hit');
    expect(targets.some(e=>e.targetId==='target0'&&!e.data?.secondary)).toBe(true);
    expect(targets.some(e=>e.targetId==='target1'&&e.data?.secondary)).toBe(true);
    expect(targets.some(e=>e.targetId==='target2')).toBe(false);
  }finally{for(const r of [paladin,near,miss,guard])r.dispose();}
});

it('the Priest pays for one real sanctuary cleansing, not an automatic buff or repeated immunity',()=>{
  const r=rehearsal('priest',[[1300,447]]);
  try{
    const p=r.sim.player;
    r.tap('KeyP');r.step(31);
    expect(p.statuses.ward).toBeGreaterThan(0);
    expect(p.statuses.professionBlessing??0).toBe(0);
    expect(r.move('priest_banner').filter(e=>e.kind==='sanctuary-cleansing')).toHaveLength(0);
    r.sim.hit(p,{attacker:r.sim.enemies[0],move:'field-chain',dir:-1,element:'frost',amount:p.maxHp*.08,poise:2,slow:.45});
    expect(p.statuses.slow).toBeGreaterThan(1);
    r.step(45);
    expect(r.move('priest_banner').filter(e=>e.type==='zone'&&e.kind==='sanctuary-cleansing')).toHaveLength(1);
    expect(p.statuses.slow).toBe(0);
    expect(p.statuses.slowPower).toBe(0);
    p.statuses.burn=2;r.step(50);
    expect(p.statuses.burn).toBeGreaterThan(0);
    expect(r.move('priest_banner').filter(e=>e.type==='zone'&&e.kind==='sanctuary-cleansing')).toHaveLength(1);
  }finally{r.dispose();}
});

it('priest keeps both feet planted across four neutral presses but still moves under input',()=>{
  const r=rehearsal('priest',[[463,447]]);
  try{
    for(let i=0;i<4;i++){r.tap('KeyJ');r.step(21);}
    const starts=r.events.filter(e=>e.type==='action'&&e.phase==='start'&&e.moveId?.startsWith('priest_normal_'));
    expect(starts.map(e=>e.x)).toEqual([400,400,400,400]);
    expect(r.sim.player.x).toBe(400);
    expect(r.events.some(e=>e.type==='hit'&&e.moveId==='priest_normal_1')).toBe(true);
    r.input.setKey('KeyA',true);r.tap('KeyJ');r.step(20);r.input.setKey('KeyA',false);
    expect(r.sim.player.x).toBeLessThan(385);
  }finally{r.dispose();}
});
