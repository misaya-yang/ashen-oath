import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {restoreCampaign} from '../../src/save/migrate';
import {content} from '../../src/data/content';
import {lessonsFor} from '../../src/data/learnable';
import {eligibleWeaveArts} from '../../src/domain/artWeave';
import {auxiliaryArts} from '../../src/data/auxiliaryArts';
import type {PathId} from '../../src/data/advancedArts';
import type {SkillDefinition} from '../../src/shared/types';

function veteran(path:PathId){
 const c=Campaign.create(path==='mage'||path==='elementalist'?'mage':'swordsman','standard',null);
 c.state.level=30;c.currentBook().points=40;
 if(path!=='swordsman'&&path!=='mage')c.switchProfession(path);
 return c;
}
function reload(c:Campaign){
 const state=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!;
 return new Campaign(state,null);
}
function points(c:Campaign){return c.state.profession?c.professionSp():c.currentBook().points;}
function learn(c:Campaign,id:string){return c.state.profession?c.learnProfessionSkill(id):c.learn(id);}
function trial(c:Campaign,s:SkillDefinition){
 const player=c.getLoadout(),input=new InputController(new EventTarget() as Window);
 const sim=new CombatSystem({player,width:1600,spawn:{x:410,y:445},difficulty:'standard',enemies:
   [499,625,848].map((x,i)=>({id:'mob'+i,definition:{...content.enemies.ashbone,speed:0,block:0,poise:900,hp:10000,moves:[]},pack:0,x,y:445,authoredMoves:true}))});
 let started=false,touched=false,benefit=false,paid=false;
 try{
   input.selectPage(1);input.setKey('KeyU',true);
   for(let i=0;i<200;i++){
     if(i===60)input.setKey('KeyU',false);
     if(sim.snapshot.chainWindow?.skillId===s.id&&i%16===12){input.setKey('KeyU',false);input.setKey('KeyU',true);}
     sim.update(1/60,input.sample());
     for(const e of sim.drainEvents()){
       if(e.moveId===s.id&&e.phase==='start'&&e.type==='action')started=true;
       if(e.moveId===s.id&&e.type==='hit'&&(e.amount??0)>0)touched=true;
     }
     const p=sim.player;
     benefit||=p.statuses.ward>0||p.statuses.guard>0||p.statuses.professionFury>0||p.statuses.professionBlessing>0;
     paid||=p.cooldowns[s.id]>0&&(p.stamina<p.maxStamina||p.mana<p.maxMana);
   }
   expect(started,s.name).toBe(true);expect(paid,s.name).toBe(true);
   if(!touched)expect(benefit,s.name+' / '+s.effect).toBe(true);
 }finally{sim.dispose();input.dispose();}
}

for(const path of ['mage','elementalist','paladin','guardian','swordsman','assassin','priest'] as const){
 it(path+' can spend points on every lesson and land it from a second bar or gain a defensive effect',()=>{
   const c=veteran(path);
   expect(c.getLoadout().skillDefinitions).toHaveLength(50);
   const available=points(c);
   for(const s of lessonsFor(path)){
     expect(c.bindExtraSkill(s.id,0)).toBe(false);
     expect(learn(c,s.id),s.name).toBe(true);
     expect(c.bindExtraSkill(s.id,0)).toBe(true);
     expect(eligibleWeaveArts(c.state).some(a=>a.id===s.id)).toBe(true);
     trial(c,s);
   }
   const restored=reload(c);
   expect(points(restored)).toBe(available-lessonsFor(path).length);
   expect(restored.state.profession?restored.resetProfessionBook():restored.resetBook()).toBe(true);
   const clean=reload(restored);
   expect(points(clean)).toBe(available);expect(clean.getLoadout().reserveSkills).toBeUndefined();
   expect(lessonsFor(path).some(s=>clean.getLoadout().skills[s.id])).toBe(false);
 });
}
it('twenty skills remain unique across profile swap, resume, primary swaps and invalid saves',()=>{
 let c=veteran('guardian');
 const list=lessonsFor('guardian');
 for(let i=0;i<12;i++){
   expect(learn(c,list[i].id)).toBe(true);expect(c.bindExtraSkill(list[i].id,i)).toBe(true);
 }
 const full=c.getLoadout(),original=[...full.reserveSkills!];
 expect(new Set([...full.equipped,...original,...auxiliaryArts(full).map(a=>a.id)]).size).toBe(20);
 expect(c.saveBuild(1)).toBe(true);
 expect(c.bindProfessionSkill(list[0].id,0)).toBe(true);
 expect(c.getLoadout().reserveSkills![0]).toBe(full.equipped[0]);
 c.switchClass('mage');expect(c.getLoadout().reserveSkills).toBeUndefined();
 c=savedAsGuardian(c);expect(c.loadBuild(1)).toBe(true);
 expect(c.getLoadout().reserveSkills).toEqual(original);
 expect(c.bindExtraSkill('guardian_awakening',0)).toBe(false);
 expect(c.bindExtraSkill(list[12].id,0)).toBe(false);
 const slots=c.state.skillPages!.guardian!.slots;
 slots[0]=slots[1];slots[3]='mage_lesson_1';slots[4]=full.equipped[1];
 const once=reload(c),twice=reload(once);
 expect(once.getLoadout().reserveSkills?.slice(0,5)).toEqual([list[1].id,null,list[2].id,null,null]);
 expect(once.state.skillPages).toEqual(twice.state.skillPages);
 function savedAsGuardian(hero:Campaign){const copy=reload(hero);copy.switchProfession('guardian');return copy;}
});
it('a press stays on its page, including the charge bit and a buffered press released before sampling',()=>{
 const i=new InputController(new EventTarget() as Window);
 try{
  i.selectPage(3);i.setKey('KeyP',true);expect(i.selectPage(0)).toBe(false);
  expect(i.sample().heldSlots).toBe(1<<19);
  i.setKey('KeyP',false);i.selectPage(1);i.trigger('slot0');i.selectPage(2);
  const frame=i.sample();expect(frame.events?.[0].slot).toBe(8);
  i.trigger('slot1');expect(i.sample().skill).toBe(13);
  i.trigger('slot4');expect(i.sample().skill).toBe(4);
  i.trigger('slot6');expect(i.sample().skill).toBe(6);
 }finally{i.dispose();}
});
it('a level gate, real point debit, slot and cooldown survive repeated save round trips',()=>{
 const c=Campaign.create('mage','standard',null);
 const first=lessonsFor('mage')[0],late=lessonsFor('mage').at(-1)!;
 expect(c.learn(late.id)).toBe(false);
 expect(c.learn(first.id)).toBe(true);expect(c.currentBook().points).toBe(1);
 expect(c.learn(first.id)).toBe(true);expect(c.currentBook().points).toBe(0);
 expect(c.learn(first.id)).toBe(false);
 expect(c.bindExtraSkill(first.id,11)).toBe(true);
 expect(c.saveBuild(0)).toBe(true);
 const copy=reload(reload(c));
 expect(copy.getLoadout().skills[first.id]).toBe(2);
 expect(copy.getLoadout().reserveSkills?.[11]).toBe(first.id);
 expect(copy.equipSkill(first.id,1)).toBe(true);
 expect(copy.loadBuild(0)).toBe(true);
 expect(copy.getLoadout().reserveSkills?.[11]).toBe(first.id);
 const sim=new CombatSystem({player:copy.getLoadout(),enemies:[],spawn:{x:400,y:445},width:1600,difficulty:'standard'});
 const input=new InputController(new EventTarget() as Window);
 try{
  input.selectPage(3);input.trigger('slot3');
  for(let k=0;k<30;k++)sim.update(1/60,input.sample());
  expect(sim.player.cooldowns[first.id]).toBeGreaterThan(0);
  input.selectPage(0);sim.update(1/60,input.sample());
  input.selectPage(3);input.trigger('slot3');
  for(let k=0;k<30;k++)sim.update(1/60,input.sample());
  expect(sim.drainEvents().filter(e=>e.type==='action'&&e.moveId===first.id&&e.phase==='start')).toHaveLength(1);
 }finally{input.dispose();sim.dispose();}
});
