import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content,type BossDefinition} from '../../src/data/content';
import {advancedSkillsFor,type PathId} from '../../src/data/advancedArts';
import type {CombatEvent,VisualSettings,ZoneViewState} from '../../src/shared/types';
import {ContactBodyInk,drawBodyBeam} from '../../src/game/vfx/contactBodyInk';
import {skillReadout} from '../../src/ui/skillReadout';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const close of cleanup.splice(0))close();});
const quiet:BossDefinition={...content.enemies.ashbone,moves:[],hp:30000,poise:30000,speed:0,block:0};

function hero(job:PathId){
  const c=Campaign.newGame(job==='mage'?'mage':'swordsman','standard',null);
  c.state.level=30;
  if(job!=='mage'&&job!=='swordsman')c.switchProfession(job);
  c.currentBook().points=60;
  for(const [slot,s] of advancedSkillsFor(job).entries()){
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

function practice(job:PathId,gaps=[[92,0]],definition=quiet,character=hero(job)){
  const book=character.getLoadout(),spawn={x:500,y:445};
  const sim=new CombatSystem({player:book,width:2000,difficulty:'standard',seed:19,spawn,
    enemies:gaps.map(([dx,dy],i)=>({id:'foe'+i,pack:0,definition,x:spawn.x+dx,y:spawn.y+dy}))});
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
  const hits=(moveId:string)=>events.filter(e=>e.actorId==='player'&&e.type==='hit'&&e.moveId===moveId);
  const marks=(moveId:string)=>events.filter(e=>e.actorId==='player'&&e.type==='zone'&&e.phase==='mark'&&e.moveId===moveId);
  return {sim,events,tick,tap,key,hits,marks,p:sim.player,foe:sim.enemies[0]};
}

it('the star mage follows a flank; the elementalist must aim and can pierce a fixed line',()=>{
  const mage=practice('mage',[[380,-69]]);
  mage.tap('KeyU');mage.tick(140);
  expect(mage.hits('mage_adv_1').filter(e=>!e.data?.secondary).map(e=>e.element)).toEqual(['fire','frost','lightning']);
  const straight=practice('elementalist',[[346,-79],[420,-100]]);
  straight.tap('KeyU');straight.tick(140);
  expect(straight.hits('elementalist_adv_1')).toEqual([]);
  const aimed=practice('elementalist',[[346,-79],[420,-100]]);
  aimed.key('KeyW');aimed.tap('KeyU');aimed.key('KeyW',false);
  aimed.tick(140);
  for(const foe of aimed.sim.enemies)
    expect(aimed.hits('elementalist_adv_1').filter(e=>e.targetId===foe.uid&&!e.data?.secondary).map(e=>e.element))
      .toEqual(['fire','frost','lightning']);
  expect(aimed.events.some(e=>e.moveId==='elementalist_adv_1'&&e.kind==='steam'&&e.phase==='burst')).toBe(true);
});

it('rail aim steers real lane damage across two enemies; the recoil beam has one fixed contact',()=>{
  for(const job of ['mage','elementalist'] as const){
    const a=practice(job,[[338,0],[352,-66]]);
    const id=job+'_adv_3';
    a.key('KeyO');a.tick(17);a.key('KeyO',false);
    a.tick(3);a.key('KeyW');a.tick(40);
    const beams=a.marks(id),hits=a.hits(id).filter(e=>!e.data?.secondary);
    if(job==='mage'){
      expect(beams.map(e=>e.kind)).toEqual(['body-beam']);
      expect(hits.map(e=>e.targetId)).toEqual(['foe0']);
      expect(a.p.x).toBeLessThan(455);
    }else{
      expect(beams.map(e=>e.kind)).toEqual(['rail-arc','rail-arc','rail-arc']);
      expect(beams[2].targetY!).toBeLessThan(beams[0].targetY!-80);
      expect(hits.map(e=>e.targetId)).toEqual(['foe0','foe1','foe1']);
      expect(hits.find(e=>e.targetId==='foe1'&&e.heavy)).toBeDefined();
      expect(a.p.x).toBeGreaterThan(457);
    }
  }
});

it('on a whiff an adv beam still leaves its origin, but never manufactures on-hit shake',()=>{
  const a=practice('mage',[[1550,0]]);
  a.tap('KeyO');a.tick(44);
  expect(a.marks('mage_adv_3').map(e=>e.kind)).toEqual(['body-beam']);
  expect(a.hits('mage_adv_3')).toEqual([]);
  expect(a.events.some(e=>e.actorId==='player'&&e.type==='shake')).toBe(false);
});

it('gravity pulls and lifts, but the elemental prison holds its target and freezes the near rank',()=>{
  for(const job of ['mage','elementalist'] as const){
    const a=practice(job,[[180,0],[296,0]]);
    const id=job+'_adv_4',rear=a.sim.enemies[1];
    a.tap('KeyP');a.tick(12);
    const ceiling=job==='mage',before=796;
    expect(a.foe.z>44).toBe(ceiling);
    const lock=a.events.find(e=>e.moveId===id&&e.phase==='lock');
    expect(lock?.kind).toBe(ceiling?'gravity':'crystal-lock');
    if(ceiling)expect(rear.x).toBeLessThan(before-3);
    else expect(rear.x).toBeCloseTo(before,1);
    a.tick(43);
    expect(a.hits(id).some(e=>e.targetId==='foe1')).toBe(true);
    expect(rear.statuses.frozen>0).toBe(!ceiling);
    expect(a.p.x).toBe(500);
  }
});

for(const job of ['mage','elementalist'] as const)it(job+' converts its restraining skill to a real boss punish without imprisoning a boss',()=>{
  const a=practice(job,[[187,0]],{...quiet,boss:true,kind:'boss'});
  a.tap('KeyP');a.tick(18);
  expect(a.hits(job+'_adv_4')).toHaveLength(1);
  expect(a.foe.poise).toBeLessThan(a.foe.maxPoise);
  expect(a.foe.z).toBe(0);
  expect(a.events.some(e=>e.phase==='lock')).toBe(false);
});

it('switching between mage and elementalist clears active rails, hit locks and stale art',()=>{
  const c=hero('elementalist');
  const a=practice('elementalist',[[320,0]],quiet,c);
  a.key('KeyO');a.tick(15);a.key('KeyO',false);a.tick(4);
  expect(a.marks('elementalist_adv_3')).toHaveLength(1);
  expect(a.sim.snapshot.zones).toHaveLength(1);
  a.sim.applyLoadout(hero('mage').getLoadout());
  expect(a.sim.snapshot.zones).toHaveLength(0);
  expect(a.p.action).toBeNull();
  a.tick(70);
  expect(a.marks('elementalist_adv_3')).toHaveLength(1);
  a.tap('KeyU');a.tick(135);
  expect(a.hits('mage_adv_1').length).toBeGreaterThan(0);
});

it('the shield is a physical resource, not a borrowed guard skill while it is in flight',()=>{
  const c=hero('guardian');
  expect(c.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
  const a=practice('guardian',[[620,0]],quiet,c);
  a.tap('KeyU');a.tick(25);
  expect(a.p.statuses.shieldAway).toBe(1);
  const art=a.sim.auxiliaryArts.find(s=>s.id==='guardian_adv_2')??c.getLoadout().skillDefinitions.find(s=>s.id==='guardian_adv_2')!;
  expect(skillReadout(art,a.p)?.label).toBe('回盾');
  const before=a.p.stamina;
  a.tap('KeyI');a.tick(24);
  expect(a.events.some(e=>e.moveId==='guardian_adv_2'&&e.kind==='shield-away')).toBe(true);
  expect(a.p.cooldowns.guardian_adv_2??0).toBe(0);
  expect(a.p.stamina).toBeGreaterThanOrEqual(before);
  a.tick(92);
  expect(a.p.statuses.shieldAway).toBe(0);
  a.tap('KeyI');a.tick(2);
  expect(a.p.action?.id).toBe('guardian_adv_2');
  expect(a.p.cooldowns.guardian_adv_2).toBeGreaterThan(0);
});

const settings:VisualSettings={effects:true,reducedShake:false,reducedFlash:false,muted:true};
const brush=()=>{
  const strokes:number[][]=[];
  const g={lineStyle:()=>g,lineBetween:(...c:number[])=>{strokes.push(c);return g;},
    strokeEllipse:()=>g,fillStyle:()=>g,fillCircle:()=>g};
  return {strokes,g:g as unknown as Parameters<typeof drawBodyBeam>[0]};
};
it('windup and whiff add no decal; an actual shield hit makes short, square contact marks',()=>{
  const surface=brush(),ground=brush(),ink=new ContactBodyInk();
  const action:CombatEvent={type:'action',actorId:'player',id:1,time:0,phase:'volley',moveId:'guardian_adv_3',kind:'body-flurry',
    x:400,y:445,z:82,data:{bodyArt:true}};
  expect(ink.consume(action)).toBe(true);
  ink.draw(surface.g,ground.g,1/60,settings);
  expect(surface.strokes).toHaveLength(0);
  expect(ink.consume({...action,type:'hit',x:620,amount:72,duration:0.10})).toBe(true);
  ink.draw(surface.g,ground.g,1/60,settings);
  expect(surface.strokes.length).toBeGreaterThan(5);
  expect(surface.strokes.every(([x,y,X,Y])=>Math.hypot(x-620,y-363)<90&&Math.hypot(X-620,Y-363)<90)).toBe(true);
  const elsewhere=brush();
  ink.draw(elsewhere.g,ground.g,.25,settings);
  expect(elsewhere.strokes).toHaveLength(0);
});
it('the live diagonal beam anchors to the release path even with decorative FX disabled',()=>{
  const z={x:560,y:445,originZ:67,targetX:976,targetY:366,life:.12,duration:.15,kind:'rail-arc'} as ZoneViewState;
  const {g,strokes}=brush();
  drawBodyBeam(g,z,{...settings,effects:false});
  expect(strokes.length).toBeGreaterThan(1);
  expect(strokes.every(s=>s[0]===560&&s[1]===378&&s[2]===976&&s[3]===299)).toBe(true);
});

it('depth follows the skill edge even if another direction arrives before the next sample',()=>{
  const a=practice('elementalist',[[346,-79],[346,79]]);
  a.key('KeyW');a.key('KeyU');a.key('KeyW',false);a.key('KeyS');a.tick();a.key('KeyU',false);a.key('KeyS',false);
  a.tick(130);
  const hits=a.hits('elementalist_adv_1').filter(e=>!e.data?.secondary);
  expect(hits.map(e=>e.targetId)).toEqual(['foe0','foe0','foe0']);
});

it('shield-stance follow-ups and charged swings cannot impersonate the shield after throwing it',()=>{
  const c=hero('guardian');
  expect(c.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
  expect(c.bindProfessionSkill('guardian_ram',1)).toBe(true);
  const a=practice('guardian',[[1500,0]],quiet,c);
  a.tap('KeyU');a.tick(24);
  expect(a.p.statuses.shieldAway).toBe(1);
  a.tap('KeyI');a.tick(4);
  expect(a.events.some(e=>e.moveId==='guardian_ram'&&e.kind==='shield-away')).toBe(true);
  expect(a.p.cooldowns.guardian_ram??0).toBe(0);
  a.key('KeyJ');a.tick(62);a.key('KeyJ',false);a.tick(30);
  expect(a.events.some(e=>e.moveId==='guardian_charged')).toBe(false);
  expect(a.events.find(e=>e.moveId==='guardian_short_charge'&&e.phase==='strike')).toMatchObject({actorClass:'guardian',element:'physical',shieldStroke:a.p.statuses.shieldAway?'fist':'drive'});
  expect(a.events.some(e=>e.moveId==='sword_heavy')).toBe(false);
});
