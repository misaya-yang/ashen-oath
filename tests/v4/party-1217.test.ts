import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {professionBar} from '../../src/domain/professionBars';
import {baseSpentSP,totalEarnedSP} from '../../src/domain/progression';
import {restoreCampaign} from '../../src/save/migrate';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content,type BossDefinition} from '../../src/data/content';
import {advancedSkillsFor,type PathId} from '../../src/data/advancedArts';
import {runesForPath} from '../../src/data/skillRunes';
import type {CombatEvent} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const close of cleanup.splice(0))close();});
const jobs:PathId[]=['mage','elementalist','swordsman','guardian','assassin','priest','paladin'];
const quiet:BossDefinition={...content.enemies.ashbone,moves:[],hp:30000,poise:30000,speed:0,block:0};

function hero(job:PathId,all=true){
  const c=Campaign.newGame(job==='mage'?'mage':'swordsman','standard',null);
  c.state.level=30;
  if(job!=='mage'&&job!=='swordsman')c.switchProfession(job);
  c.currentBook().points=60;
  if(all)for(const [slot,s] of advancedSkillsFor(job).entries()){
    if(c.state.profession){
      expect(c.learnProfessionSkill(s.id)).toBe(true);
      expect(c.bindProfessionSkill(s.id,slot)).toBe(true);
    }else{
      expect(c.learn(s.id)).toBe(true);
      expect(c.equipSkill(s.id,slot)).toBe(true);
    }
  }
  return c;
}

function practice(job:PathId,slug='',gaps=[92],definition=quiet,character=hero(job)){
  if(slug)expect(character.toggleSkillRune(job+'_rune_'+slug)).toBe(true);
  const book=character.getLoadout(),spawn={x:500,y:445};
  const sim=new CombatSystem({player:book,width:2000,difficulty:'standard',seed:19,spawn,
    enemies:gaps.map((dx,i)=>({id:'foe'+i,pack:0,definition,x:spawn.x+dx,y:spawn.y}))});
  let clock=0;
  const target=new EventTarget() as Window;
  Object.defineProperty(target,'performance',{value:{now:()=>clock}});
  const input=new InputController(target),events:CombatEvent[]=[];
  cleanup.push(()=>{sim.dispose();input.dispose();});
  const key=(code:string,held=true)=>input.setKey(code,held);
  function tick(n=1){
    for(let i=0;i<n;i++){
      clock+=1000/60;
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
    }
  }
  function tap(code:string){key(code);tick();key(code,false);tick();}
  function moon(){
    const cp=sim.checkpoint();
    cp.bloodMoon={remaining:9,cooldown:27,finisherUsed:false};
    sim.restore(cp);
  }
  const hits=(moveId:string)=>events.filter(e=>e.actorId==='player'&&e.type==='hit'&&e.moveId===moveId);
  const volleys=()=>events.filter(e=>e.type==='action'&&e.phase==='volley');
  return {sim,events,tick,tap,key,moon,hits,volleys,book,p:sim.player,foe:sim.enemies[0]};
}

for(const job of ['mage','elementalist'] as const){
  it(job+' holds J into a spell, not a sword swing, and casts even after a melee character was selected',()=>{
    const c=hero('swordsman',false);
    if(job==='elementalist')c.switchProfession(job);else c.switchClass('mage');
    const a=practice(job,'',[210],quiet,c);
    a.key('KeyJ');a.tick(75);a.key('KeyJ',false);a.tick(80);
    expect(a.events.some(e=>e.moveId===(job==='mage'?'mage_charge':'elementalist_gather')&&e.phase==='start'&&e.element==='arcane')).toBe(true);
    expect(a.hits(job==='mage'?'mage_prism':'elementalist_prism').length).toBeGreaterThan(0);
    expect(a.events.some(e=>e.type==='projectile'&&e.phase==='release')).toBe(true);
    expect(a.events.filter(e=>e.actorId==='player'&&(e.actorClass!==job||e.element==='sword'||e.kind==='cut'))).toEqual([]);
    expect(a.p.x).toBe(500);
  });

  it(job+' launches three staggered projectiles before distant targets take damage; blood moon cannot eat a beat',()=>{
    for(const fast of [false,true]){
      const a=practice(job,'',[360]);
      if(fast)a.moon();
      a.tap('KeyU');a.tick(14);
      expect(a.volleys().length).toBeGreaterThan(0);
      expect(a.foe.hp).toBe(a.foe.maxHp);
      a.tick(100);
      expect(a.events.filter(e=>e.type==='projectile'&&e.phase==='release').map(e=>e.element)).toEqual(['fire','frost','lightning']);
      expect(a.hits(job+'_adv_1').filter(e=>!e.data?.secondary).map(e=>e.element)).toEqual(['fire','frost','lightning']);
      expect(a.p.x).toBe(500);
      expect(a.events.filter(e=>e.kind==='flurry-beat'||e.kind==='body-flurry')).toEqual([]);
    }
  });

  it(job+' executes with a single beam, then blood moon triggers a spell, not a blade',()=>{
    const a=practice(job,'',[86],{...quiet,poise:1,boss:true,kind:'boss'});
    a.tap('KeyJ');a.tick(35);
    expect(a.foe.statuses.bossCollapse).toBeGreaterThan(0);
    a.tap('KeyE');a.tick(75);
    expect(a.hits('boss_execute')).toHaveLength(1);
    expect(a.events.filter(e=>e.moveId==='boss_execute'&&e.phase==='strike').map(e=>e.kind)).toEqual(['beam']);
    expect(a.p.x).toBe(500);
    a.moon();a.tap('KeyG');a.tick(30);
    expect(a.events.filter(e=>e.phase==='finisher').map(e=>e.element)).toEqual(['arcane']);
    expect(a.events.filter(e=>e.actorId==='player'&&e.element==='sword')).toEqual([]);
  });

  it(job+' steers vertically, powers a beam then recoils, and casts a ranged hold without body contact',()=>{
    const dash=practice(job,'',[400]);
    dash.key('KeyS');dash.tap('KeyI');dash.tick(11);
    expect(dash.p.x).toBeCloseTo(500,1);expect(dash.p.y).toBeGreaterThan(515);
    const channel=practice(job,'',[384]);
    channel.key('KeyO');channel.tick(62);channel.key('KeyO',false);channel.tick(65);
    expect(channel.hits(job+'_adv_3').length).toBeGreaterThan(0);
    expect(channel.p.x).toBeLessThan(470);
    const hold=practice(job,'',[210]);
    hold.tap('KeyP');hold.tick(70);
    expect(hold.hits(job+'_adv_4')).toHaveLength(1);
    expect(hold.events.filter(e=>e.kind==='grab-slam'||e.kind==='grab-lock')).toHaveLength(0);
    expect(hold.p.x).toBe(500);
  });
}

for(const job of ['swordsman','mage'] as const){
  it(job+' can actually perform ↑↑J after rebinding the first slot, including hold-release skills',()=>{
    const a=practice(job);
    a.tap('KeyW');a.tap('KeyW');a.key('KeyJ');a.tick(28);
    a.key('KeyJ',false);a.tick(70);
    expect(a.events.some(e=>e.kind==='manual-command'&&e.moveId===job+'_adv_1')).toBe(true);
    expect(a.hits(job+'_adv_1').length).toBeGreaterThan(0);
    expect(a.events.some(e=>e.moveId===job+'_charge')).toBe(false);
  });
  it(job+' has no SP arbitrage via ranking up, changing profession or resetting a book',()=>{
    const c=hero(job,false),before=totalEarnedSP(c.state);
    for(const skill of advancedSkillsFor(job)){
      for(let i=0;i<skill.maxRank;i++){
        expect(c.learn(skill.id)).toBe(true);
        expect(totalEarnedSP(c.state)).toBe(before);
        expect(c.bookResetRefund()).toBe(baseSpentSP(c.state));
      }
    }
    const path=job==='mage'?'elementalist':'paladin';
    c.switchProfession(path);
    expect(c.professionSp()).toBe(before);
    c.switchClass(job);
    expect(c.resetBook()).toBe(true);
    expect(c.currentBook().points).toBe(before);
  });
}

for(const job of jobs){
  it(job+' applies all six forms independently; removing a rune restores the pristine skill catalog',()=>{
    const c=hero(job),runes=runesForPath(job);
    expect(new Set(runes.map(r=>r.moveId)).size).toBe(6);
    for(const r of runes){
      const read=()=>c.getLoadout().skillDefinitions.find(s=>s.id===r.moveId);
      const original=structuredClone(read());
      expect(original).toBeDefined();
      expect(c.toggleSkillRune(r.id)).toBe(true);
      expect(read()).toMatchObject(r.form);
      expect(read()).not.toEqual(original);
      expect(c.toggleSkillRune(r.id)).toBe(true);
      expect(read()).toEqual(original);
    }
  });

  if(job!=='swordsman'&&job!=='mage')it(job+' removes dead slots on respec and legacy save load without reverting valid bindings',()=>{
    const c=hero(job),normal=professionBar(hero(job,false).state,job);
    expect(c.bindProfessionSkill(normal[3],0)).toBe(true);
    const old=structuredClone(c.state);
    delete old.professionBooks;
    const fixed=restoreCampaign(old,null)!;
    expect(c.resetProfessionBook()).toBe(true);
    for(const state of [fixed,c.state]){
      const bar=professionBar(state,job);
      expect(bar[0]).toBe(normal[3]);
      expect(new Set(bar)).toEqual(new Set(normal));
    }
    expect(c.professionSp()).toBe(60);
  });
}

for(const [job,rune,code] of [
  ['swordsman','iai_walk','KeyU'],['mage','star_cannon','KeyO'],['elementalist','rail_beam','KeyO'],
  ['paladin','retribution','KeyO'],['guardian','train','KeyU'],
] as const)it(job+' rune allows movement during the actual charge, not only in the preview',()=>{
  const travel=(slug:string)=>{
    const a=practice(job,slug,[460]);
    a.key('KeyD');a.key(code);a.tick(18);return a.p.x;
  };
  expect(travel(rune)-travel('')).toBeGreaterThan(14);
});

for(const [job,rune,code,base,full] of [
  ['swordsman','seven_gale','KeyI',7,9],['priest','frenzy','KeyO',4,6],['guardian','gate_push','KeyO',4,5],
] as const)it(job+' rune adds real attack beats',()=>{
  for(const slug of ['',rune]){
    const a=practice(job,slug);
    a.tap(code);a.tick(155);
    expect(a.volleys()).toHaveLength(slug?full:base);
  }
});

for(const [job,rune,code,base] of [
  ['assassin','four_step','KeyO',4],['mage','storm_wing','KeyI',2],['paladin','dawn_leap','KeyP',2],['elementalist','frost_surf','KeyI',2],
] as const)it(job+' rune extends the redirect chain only once and cannot restart during cooldown',()=>{
  for(const slug of ['',rune]){
    const a=practice(job,slug,[1440]);
    for(let i=0;i<base+2;i++){a.tap(code);a.tick(15);}
    expect(a.volleys()).toHaveLength(base+Number(!!slug));
    expect(a.volleys().at(-1)?.heavy).toBe(true);
  }
});

for(const [job,rune] of [['mage','gravity'],['elementalist','ice_grip']] as const)
  it(job+' rune actually reaches a previously out-of-range target',()=>{
    for(const slug of ['',rune]){
      const a=practice(job,slug,[320]);
      a.tap('KeyP');a.tick(72);
      expect(a.hits(job+'_adv_4')).toHaveLength(Number(!!slug));
    }
  });

it('piercing the front line with the caster rune changes the number of hits on the rear target',()=>{
  for(const slug of ['','tri_whip']){
    const a=practice('mage',slug,[265,410]);
    a.tap('KeyU');a.tick(90);
    expect(a.hits('mage_adv_1').filter(e=>!e.data?.secondary&&e.targetId===a.sim.enemies[1].uid)).toHaveLength(slug?3:1);
  }
});

it('priest and assassin runes change trajectories, not just damage',()=>{
  for(const job of ['priest','assassin'] as const){
    const r=job==='priest'?'meteor':'thousand';
    const a=practice(job,r,[152]),b=practice(job,'',[152]);
    for(const x of [a,b]){x.tap(job==='priest'?'KeyP':'KeyU');x.tick(92);}
    if(job==='priest')expect(a.p.x-b.p.x).toBeGreaterThan(35);
    else expect(a.foe.x).toBeLessThan(b.foe.x-15);
  }
});

for(const job of jobs)it(job+' rank five awakening honors its real cooldown and lands damage',()=>{
  const c=hero(job),id=job+'_ult2';
  for(let i=0;i<4;i++)expect(c.state.profession?c.learnProfessionSkill(id):c.learn(id)).toBe(true);
  const a=practice(job,'',[155],quiet,c);
  a.key('KeyG');a.tick();
  expect(a.p.cooldowns[id]).toBeCloseTo(25.2,1);
  a.key('KeyG',false);a.tick(240);
  expect(a.hits(id).length).toBeGreaterThan(0);
  if(a.p.classId==='mage')expect(a.events.filter(e=>e.actorId==='player'&&e.element==='sword')).toEqual([]);
});

it('paladin launches at the end of a combo only with the ascension rune equipped',()=>{
  for(const rune of ['','holy_three']){
    const a=practice('paladin',rune);
    a.tap('KeyU');
    let peak=0;
    for(let i=0;i<90;i++){a.tick();peak=Math.max(peak,a.foe.z);}
    expect(peak>15).toBe(!!rune);
  }
});

it('mage fire mastery increases only the fire hit in a mixed volley',()=>{
  const volley=(fire:boolean)=>{
    const c=hero('mage');
    c.state.defeated.push('rootwarden');
    if(fire)expect(c.learn('ember_memory')).toBe(true);
    const a=practice('mage','',[300],quiet,c);
    a.tap('KeyU');a.tick(96);
    return a.hits('mage_adv_1').filter(e=>!e.data?.secondary).map(e=>e.amount!);
  };
  const base=volley(false),mastered=volley(true);
  expect(mastered).toHaveLength(3);
  expect(mastered[0]).toBeGreaterThan(base[0]);
  expect(mastered.slice(1)).toEqual(base.slice(1));
});

it('holding a movement direction while pressing J never steals the mage normal as a slotted command',()=>{
  const a=practice('mage','',[212]);
  a.tap('KeyW');a.key('KeyW');a.tap('KeyJ');a.tick(1);a.key('KeyW',false);a.tick(35);
  expect(a.hits('mage_spark')).toHaveLength(1);
  expect(a.events.some(e=>e.kind==='manual-command')).toBe(false);
});
