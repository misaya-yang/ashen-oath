import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {advancedSkillsFor,type PathId} from '../../src/data/advancedArts';
import {vaultBoss} from '../../src/data/vaultEnemies';
import type {CombatEvent,EnemyDefinition} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const close of cleanup.splice(0))close();});
const quiet={...content.enemies.ashbone,moves:[],hp:30000,poise:30000,speed:0};
function arena(path:PathId,definition:EnemyDefinition=quiet,gap=89){
  const c=Campaign.newGame(path==='mage'?'mage':'swordsman','standard',null);
  c.state.level=30;
  if(path!=='mage'&&path!=='swordsman')c.switchProfession(path);
  c.currentBook().points=30;
  for(const [slot,s] of advancedSkillsFor(path).entries()){
    if(c.state.profession){c.learnProfessionSkill(s.id);c.bindProfessionSkill(s.id,slot);}
    else{c.learn(s.id);c.equipSkill(s.id,slot);}
  }
  const sim=new CombatSystem({player:c.getLoadout(),width:1500,difficulty:'standard',seed:19,spawn:{x:600,y:445},
    enemies:[{id:'target',definition,pack:0,x:600+gap,y:445}]});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  cleanup.push(()=>{sim.dispose();input.dispose();});
  const key=(code:string,held=true)=>input.setKey(code,held);
  const tap=(code:string)=>{key(code);key(code,false);};
  const tick=(n=1)=>{for(let i=0;i<n;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
  return {key,tap,tick,events,p:sim.player,e:sim.enemies[0],sim};
}
const paths:PathId[]=['guardian','priest','mage','swordsman','assassin','elementalist','paladin'];
for(const job of paths)for(const [slot,button] of ['KeyU','KeyI','KeyO','KeyP','KeyG'].entries()){
  it(job+' '+button+' lands on a live enemy and returns control',()=>{
    const {key,e,p,tick,events}=arena(job);
    key(button);tick(90);key(button,false);tick(122);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(events.some(h=>h.type==='hit'&&h.targetId===e.uid&&h.actorId===p.uid)).toBe(true);
    expect(p.action).toBeNull();
    expect(p.z).toBe(0);
    key('KeyA');const x=p.x;tick(13);expect(p.x).toBeLessThan(x);
  });
}
it('steers a second dash across both axes during cooldown without paying twice',()=>{
  const {p,key,tap,tick,events}=arena('assassin',quiet,620);
  key('KeyS');key('KeyD');tap('KeyO');tick(14);
  const {x,y,stamina}=p;
  expect(x).toBeGreaterThan(705);expect(y).toBeGreaterThan(490);
  key('KeyS',false);key('KeyD',false);key('KeyW');key('KeyA');tap('KeyO');tick(13);
  expect(p.x).toBeLessThan(x-100);expect(p.y).toBeLessThan(y-45);
  expect(p.stamina).toBeGreaterThanOrEqual(stamina);
  expect(events.filter(e=>e.phase==='volley')).toHaveLength(2);
});
it('charge is owned by its physical slot and the release hits once',()=>{
  for(const code of ['KeyU','TouchSlot0']){
    const hold=arena('guardian'),tap=arena('guardian');
    hold.key(code);tap.tap(code);hold.tick(24);tap.tick(24);
    expect(hold.e.hp).toBe(hold.e.maxHp);expect(tap.e.hp).toBeLessThan(tap.e.maxHp);
    hold.tick(22);hold.key(code,false);hold.tick(30);
    expect(hold.e.hp).toBeLessThan(tap.e.hp);
    expect(hold.events.filter(e=>e.kind==='charge-full')).toHaveLength(1);
    expect(hold.events.filter(e=>e.phase==='strike'&&e.actorId===hold.p.uid)).toHaveLength(1);
  }
});
it('chain catches at mid range, lifts and drops behind the priest',()=>{
  const {p,e,tap,tick}=arena('priest',quiet,201);
  tap('KeyI');tick(12);expect(e.z).toBeGreaterThan(110);
  tick(15);expect(e.x).toBeLessThan(p.x-70);expect(e.hp).toBeLessThan(e.maxHp);
  tick(70);expect(e.z).toBe(0);
});
for(const id of ['vault-castellan','vault-choirmaster','vault-beast'] as const){
  it(id+' rewards its own ritual response, never waiting alone',()=>{
    for(const respond of [false,true]){
      const r=arena('guardian',vaultBoss(id,{hp:6,damage:1,speed:1}),180);
      r.e.hp=Math.floor(r.e.maxHp*.45);
      const seen=new Set<string>();
      for(let i=0;i<450;i++){
        const mark=r.sim.snapshot.field?.marks[0];
        if(mark&&respond&&!seen.has(mark.guest!)&&mark.progress>(id==='vault-beast'?.71:id==='vault-castellan'?.87:.16)){
          seen.add(mark.guest!);
          r.tap(id==='vault-beast'?'Space':id==='vault-castellan'?'KeyK':'KeyG');
        }
        r.tick();
        if(r.events.at(-1)?.kind==='ritual-break'||r.e.statuses.bossCollapse>0)break;
      }
      expect(r.events.some(e=>e.kind==='ritual-break')).toBe(respond);
      if(respond){expect(r.e.poise).toBe(0);expect(r.e.statuses.bossCollapse).toBeCloseTo(4.5);}
      else expect(r.p.hp).toBeLessThan(r.p.maxHp);
    }
  });
}
it('saves a half-finished pillar fight and pays once on the second kill, in either order',()=>{
  for(const first of [0,1]){
    const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
    const c=Campaign.newGame('mage','standard',store);
    c.state.runCounter=39;
    expect(c.enterDelve('dungeon')).toBe(true);
    const pillar=c.currentRoom()!.objects!.find(o=>o.id.endsWith('-abyss'))!;
    expect(c.inspectObject(pillar.id,pillar)).toBe(false);
    for(const s of c.spawns())expect(c.recordKill(s.id)).toBe(true);
    const before=JSON.stringify(c.state.gear);
    expect(c.inspectObject(pillar.id,{x:30,y:445})).toBe(false);
    expect(c.inspectObject(pillar.id,pillar)).toBe(true);
    expect(JSON.stringify(c.state.gear)).toBe(before);
    const guards=c.spawns();expect(guards).toHaveLength(2);
    expect(guards.every(s=>s.definition.elite&&s.definition.affixes?.length===2)).toBe(true);
    expect(c.recordKill(guards[first].id)).toBe(true);
    const resume=Campaign.load(store)!;
    expect(resume.spawns().map(s=>s.id)).toEqual([guards[1-first].id]);
    expect(resume.roomClear()).toBe(false);
    expect(resume.recordKill(guards[1-first].id)).toBe(true);
    const paid=Campaign.load(store)!;
    expect(paid.roomClear()).toBe(true);
    expect(paid.state.gear?.items.at(-1)?.rarity).toMatch(/^(epic|mythic)$/);
    const state=JSON.stringify(paid.state);
    expect(paid.recordKill(guards[first].id)).toBe(false);
    expect(paid.inspectObject(pillar.id,pillar)).toBe(false);
    expect(JSON.stringify(paid.state)).toBe(state);
  }
});

it('the priest swings one chain side each beat and does not shake the camera on a whiff',()=>{
  const r=arena('priest',quiet,89);
  const left=r.sim.enemies[0];left.x=r.p.x-89;
  const right={...left,uid:'right',x:r.p.x+89,statuses:{},cooldowns:{}};
  r.sim.enemies.push(right);
  r.key('KeyU');r.tick(49);r.key('KeyU',false);r.tick(65);
  const hits=r.events.filter(e=>e.moveId==='priest_adv_1'&&e.type==='hit');
  expect(hits.length).toBeGreaterThan(2);
  const first=hits.find(e=>!e.heavy)!;
  expect(first.targetId).toBe('right');
  expect(hits.some(e=>e.targetId===left.uid&&e.time>first.time)).toBe(true);
  expect(hits.filter(e=>e.heavy).map(e=>e.targetId)).toEqual(['right']);
  const whiff=arena('priest',quiet,800);
  whiff.tap('KeyU');whiff.tick(75);
  expect(whiff.events.some(e=>e.kind==='chain-hammer'&&e.data?.release===true)).toBe(true);
  expect(whiff.events.some(e=>e.type==='hit'||e.type==='shake')).toBe(false);
});

it('a committed holy guard charge fires on a real hit before key release',()=>{
  const caught=arena('paladin'),idle=arena('paladin');
  for(const r of [caught,idle]){r.key('KeyO');r.tick(7);}
  const incoming={attacker:caught.e,move:'hand',amount:14,poise:3,element:'physical',dir:-1 as const};
  caught.p.invulnerable=0;
  expect(caught.sim.hit(caught.p,incoming)).toBe(true);
  caught.tick(8);idle.tick(8);
  const counts=(r:typeof caught)=>r.events.filter(e=>e.moveId==='paladin_adv_3'&&e.phase==='strike');
  expect(counts(caught)).toHaveLength(1);
  expect(counts(caught)[0].data?.full).toBe(true);
  expect(counts(idle)).toHaveLength(0);
  expect(caught.p.hp).toBeLessThan(caught.p.maxHp);
});

it('guardian advanced counter uses the actual shield lane, not a sword-wide rectangle',()=>{
  const r=arena('guardian'),outside={...r.e,uid:'outside',x:r.e.x+25,y:r.e.y+63,statuses:{},cooldowns:{}};
  r.sim.enemies.push(outside);
  r.key('KeyP');r.tick(8);
  const attack={attacker:r.e,move:'hand',amount:14,poise:3,element:'physical',dir:-1 as const};
  r.p.invulnerable=0;
  expect(r.sim.hit(r.p,attack)).toBe(false);
  r.tick(17);
  const hits=r.events.filter(e=>e.moveId==='guardian_adv_4'&&e.type==='hit');
  expect(hits.map(e=>e.targetId)).toEqual([r.e.uid]);
  expect(hits[0].z).toBe(62);
  expect(outside.hp).toBe(outside.maxHp);
});
