// These are M5-produced files, not M6-made replicas. See design/playtest/v6/M6/independent/interaction-audit.mjs.
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import {quickArts} from '../../src/data/auxiliaryArts';
import {SAVE_KEY} from '../../src/save/storage';
import type {ClassId,CombatEvent,ProfessionId} from '../../src/shared/types';
const roles=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
type Role=ClassId|ProfessionId;
type OldSlot={before:Record<string,unknown>;persisted:Record<string,unknown>;physical:{key:string;page:number;starts:string[]}[]};
const old=JSON.parse(readFileSync(new URL('../../design/playtest/v6/M6/independent/baseline-all.json',import.meta.url),'utf8')).slots as Record<Role,OldSlot>;
function book(c:Campaign){
 const l=c.getLoadout(),q=quickArts(l),s=c.state;return JSON.parse(JSON.stringify({classId:s.classId,job:s.profession??null,level:s.level,books:s.books,professionBooks:s.professionBooks,professionBars:s.professionBars,skillPages:s.skillPages,numberPins:s.numberPins,earned:{clears:s.clears,claims:s.claims,inventory:s.inventory,kills:s.kills,runes:s.runes,flags:s.flags},learned:l.skills,main:l.equipped,reserve:l.reserveSkills??[],number:q.numbered.map(s=>s.id),free:q.free.id,signature:q.signature.id}));
}
function arena(c:Campaign,dx=90,dy=0){
 const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',seed:21,width:1540,spawn:{x:500,y:445},enemies:[{id:'adversary',definition:{...content.enemies.ashbone,hp:7400,poise:3000,speed:0,moves:[],block:0},pack:0,x:500+dx,y:445+dy,authoredMoves:true}]});
 let f=0;const w=new EventTarget() as Window;Object.defineProperty(w,'performance',{value:{now:()=>f*1000/60}});const input=new InputController(w),events:CombatEvent[]=[];
 return{sim,input,events,get f(){return f;},tap(k:string,d?:string){if(d)input.setKey(d,true);input.setKey(k,true);input.setKey(k,false);if(d)input.setKey(d,false);},tick(){sim.update(1/60,input.sample());events.push(...sim.drainEvents());f++;},close(){input.dispose();sim.dispose();}};
}
it.each(roles)('M5 cold %s: learned, numbered, reserved, free, signature, earned story state and four actual old bindings survive reloading its saved preset',role=>{
 const b=readFileSync(new URL('../../design/playtest/v6/M6/independent/bd32e1d-slots/'+role+'.json',import.meta.url),'utf8'),disk=new Map([[SAVE_KEY,b]]),store={getItem:(k:string)=>disk.get(k)??null,setItem:(k:string,v:string)=>{disk.set(k,v);}};const c=Campaign.load(store)!;
 expect(book(c)).toEqual(old[role].before);expect(disk.get(SAVE_KEY)).toBe(b);const actual=[];
 for(const {key,page,starts} of old[role].physical){
  const x=arena(c);try{x.input.selectPage(page);x.tap(key);for(let i=0;i<100;i++)x.tick();const a=x.events.filter(e=>e.type==='action'&&e.phase==='start'&&e.actorId==='player').map(e=>e.moveId);
   expect(starts.length).toBeGreaterThan(0);expect(a).toEqual(starts);actual.push(...a);}finally{x.close();}}
 expect(new Set(actual).size).toBe(4);expect(c.loadBuild(2)).toBe(true);expect(c.save()).toBe(true);const second=Campaign.load(store)!;expect(book(second)).toEqual(old[role].persisted);
});
type Recipe={role:Role,dx:number,dy?:number,pre:[number,string][],target:string,key:string,d?:string,first:number,last:number,gap?:number,name:string};
const recipes:Recipe[]=[
 {role:'swordsman',dx:230,pre:[[0,'Digit1']],target:'aux_heel_quake',key:'Digit2',d:'KeyD',first:20,last:104,name:'收索挑空'},
 {role:'mage',dx:265,pre:[[0,'KeyJ']],target:'aux_frost_sink',key:'Digit3',d:'KeyD',first:19,last:110,name:'移井'},
 {role:'paladin',dx:86,dy:-48,pre:[[0,'Digit3'],[35,'Digit1']],target:'paladin_cross',key:'Digit2',d:'KeyD',first:48,last:139,gap:102,name:'旗印裁线'},
 {role:'assassin',dx:112,dy:7,pre:[[0,'Digit1']],target:'assassin_fan',key:'Digit2',first:13,last:97,name:'回身飞锋'},
 {role:'guardian',dx:150,pre:[[0,'Digit2']],target:'guardian_drop',key:'Digit3',d:'KeyD',first:14,last:106,name:'追盾落印'},
 {role:'priest',dx:222,pre:[[0,'KeyI']],target:'priest_quake',key:'KeyU',d:'KeyD',first:24,last:109,name:'落链钉砧'},
 {role:'elementalist',dx:215,dy:65,pre:[[0,'Digit2']],target:'elementalist_blink',key:'Digit3',d:'KeyD',first:18,last:109,name:'沿霜迁步'}];
it.each(recipes)('M5 earned $name on $role: first and last bought intent are illuminated, false/wrong/expired intents have no successful cue',o=>{
 function route(when:number,wrong=false){const c=Campaign.newGame(o.role==='mage'||o.role==='elementalist'?'mage':'swordsman','standard',null);
  if(o.role==='swordsman'||o.role==='mage')expect(c.switchClass(o.role)).toBe(true);else expect(c.switchProfession(o.role)).toBe(true);
  const a=arena(c,o.dx,o.dy??0);let active=false,remain=0,dir,first:{id:number;name:string;until:number}|undefined,firstTime=-1,lastWith=-1,firstWithout=Infinity;
  try{for(let f=0;f<when+208;f++){for(const [t,b] of o.pre)if(f===t)a.tap(b);if(f===when){const s=a.sim.snapshot;active=!!s.activeFollowSkillIds?.includes(o.target);remain=s.activeFollowRemainingMs?.[o.target]??0;dir=s.followDirections?.[o.target];a.tap(o.key,wrong?(o.d?'KeyA':'KeyD'):o.d);}
   a.tick();const s=a.sim.snapshot,confirm=s.followConfirmation;if(confirm?.name===o.name){if(!first){first={...confirm};firstTime=s.time;}lastWith=s.time;}else if(first&&!Number.isFinite(firstWithout))firstWithout=s.time;}
   const h=a.events.find(e=>e.type==='action'&&e.phase==='class-link'&&e.moveId===o.target);return{active,remain,dir,first,firstTime,lastWith,firstWithout,h};}finally{a.close();}}
 for(const at of [o.first-1,o.first,o.last,o.last+1,...o.gap?[o.gap-1,o.gap,o.gap+1]:[]]){
  const r=route(at),expected=at>=o.first&&at<=o.last&&at!==o.gap;expect(r.active,'advertised before input '+at).toBe(expected);expect(!!r.h,'real committed link '+at).toBe(expected);
  if(expected){expect(r.remain).toBeGreaterThan(0);expect(r.dir).toBe(o.d?'right':'neutral');expect(r.first).toMatchObject({id:r.h!.id,name:o.name});expect(r.first!.until-r.h!.time).toBeCloseTo(1.2,8);expect(r.firstTime).toBeCloseTo(r.h!.time,8);expect(r.lastWith).toBeLessThan(r.first!.until);expect(r.firstWithout-r.first!.until).toBeGreaterThanOrEqual(-1e-8);expect(r.firstWithout-r.first!.until).toBeLessThan(.018);}else{expect(r.first).toBeUndefined();}}
 const wrong=route(Math.floor((o.first+o.last)/2),true);expect(wrong.active).toBe(true);expect(wrong.h).toBeUndefined();expect(wrong.first).toBeUndefined();
});

it('learning the real well retires the unearned practice shortcut; a physical remap, not an obsolete shortcut, owns its paid forward follow',()=>{
 const file=new URL('../../design/playtest/v6/M6/independent/bd32e1d-slots/mage.json',import.meta.url),raw=readFileSync(file,'utf8');
 for(const mode of ['remapped-main','old-removed-key']){
  const c=Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem(){}})!;
  expect(c.learn('winter_well')).toBe(true);expect(c.equipSkill('winter_well',0)).toBe(true);
  const p=arena(c,265);try{expect(p.input.setKeyboard('slot0','KeyZ',false)).toBe(true);const opportunity=[];for(let f=0;f<170;f++){
    if(!f)p.tap('KeyJ');
    if(f===44){const s=p.sim.snapshot;opportunity.push(...s.activeFollowSkillIds??[]);expect(s.followDirections?.winter_well).toBe('right');expect(s.followDirections?.aux_frost_sink).toBeUndefined();
     expect((s.activeFollowRemainingMs?.winter_well??0)).toBeGreaterThan(0);p.tap(mode==='remapped-main'?'KeyZ':'KeyU','KeyD');}
    p.tick();
   }
   expect(opportunity).toContain('winter_well');expect(opportunity).not.toContain('aux_frost_sink');const real=p.events.filter(e=>e.phase==='class-link'&&e.kind==='well-lead').map(e=>e.moveId);
   expect(real).toEqual(mode==='old-removed-key'?[]:['winter_well']);
  }finally{p.close();}
 }
});

it('a paid ice-well in an old third-page build is labelled by its actual page and remapped physical key, and this exact button fires the follow',async()=>{
 const {comboCard}=await import('../../src/ui/skillCurriculum');
 const raw=readFileSync(new URL('../../design/playtest/v6/M6/independent/bd32e1d-slots/mage.json',import.meta.url),'utf8');
 const c=Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem(){}})!;
 expect(c.learn('winter_well')).toBe(true);expect(c.bindExtraSkill('winter_well',6)).toBe(true);
 const b=c.getLoadout();expect(b.reserveSkills?.[6]).toBe('winter_well');
 expect(b.equipped).not.toContain('winter_well');expect(quickArts(b).numbered.map(a=>a.id)).not.toContain('winter_well');
 const a=arena(c,265);try{
  expect(a.input.setKeyboard('slot2','KeyZ',false)).toBe(true);const card=comboCard('mage',b,a.input),hint=card.steps.find(v=>v.label==='放冰涡');
  a.input.selectPage(2);a.tap('KeyJ');for(let f=0;f<110;f++){if(f===44){expect(a.sim.snapshot.activeFollowSkillIds).toContain('winter_well');a.tap('KeyZ','KeyD');}a.tick();}
  expect(a.events.find(e=>e.phase==='class-link'&&e.kind==='well-lead')?.moveId).toBe('winter_well');
  expect(hint?.key).toMatch(/三|3/);expect(hint?.key).toContain('Z');
 }finally{a.close();}
});
