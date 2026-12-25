import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {quickArts} from '../../src/data/auxiliaryArts';
import {lessonsFor} from '../../src/data/learnable';
import {PROFESSION_PASSIVES,type PathId} from '../../src/data/advancedArts';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';

function change(c:Campaign,path:PathId){
  return path==='mage'||path==='swordsman'?c.switchClass(path):c.switchProfession(path);
}
function reload(c:Campaign){
  return new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
}
function veteran(path:PathId){
  const c=Campaign.create('swordsman','standard',null);
  expect(change(c,path)).toBe(true);
  c.state.level=30;c.currentBook().points=40;
  const ids=lessonsFor(path).slice(0,4).map(a=>a.id);
  for(const id of ids)expect(c.state.profession?c.learnProfessionSkill(id):c.learn(id)).toBe(true);
  return {c,ids};
}

it.each(['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const)('%s 的数字位与 Y 可以互换，换职业读档后仍可按 Y 实际释放',path=>{
  const {c,ids}=veteran(path);
  const signature=quickArts(c.getLoadout()).signature.id;
  for(const [n,id] of ids.entries())expect(c.pinNumber(id,n)).toBe(true);
  expect(c.pinNumber(ids[0],3)).toBe(true);
  expect(c.pinNumber(null,1)).toBe(true);
  expect(change(c,path==='mage'?'swordsman':'mage')).toBe(true);
  expect(c.getLoadout().numberPins).toBeUndefined();
  const g=reload(c);
  expect(change(g,path)).toBe(true);
  const book=g.getLoadout(),row=quickArts(book);
  expect(book.numberPins).toEqual([ids[3],null,ids[2],ids[0]]);
  expect(row.numbered[0].id).toBe(ids[3]);
  expect(row.numbered[2].id).toBe(ids[2]);
  expect(row.signature.id).toBe(signature);
  expect(row.free.id).toBe(ids[0]);
  expect(new Set([...row.numbered,row.signature,row.free].map(a=>a.id)).size).toBe(5);
  const sim=new CombatSystem({player:book,width:1280,difficulty:'standard',spawn:{x:240,y:445},
    enemies:[{id:'mark',definition:{...content.enemies.ashbone,hp:6000,moves:[],speed:0},x:320,y:445,pack:0}]});
  const input=new InputController(new EventTarget() as Window);
  try{
    input.selectPage(3);input.setKey('KeyY',true);
    const starts:string[]=[];
    for(let n=0;n<110;n++){
      if(n===60)input.setKey('KeyY',false);
      sim.update(1/60,input.sample());
      for(const e of sim.drainEvents())if(e.actorId==='player'&&e.type==='action'&&e.phase==='start'&&e.moveId)starts.push(e.moveId);
    }
    expect(starts).toContain(ids[0]);
    expect(starts).not.toContain(signature);
  }finally{sim.dispose();input.dispose();}
  expect(g.state.profession?g.resetProfessionBook():g.resetBook()).toBe(true);
  expect(reload(g).getLoadout().numberPins).toBeUndefined();
});

it('新手守卫把仅有的三招之一指定给 Y，仍可使用三个数字招式和独立的 4 专属',()=>{
  const c=Campaign.create('swordsman','standard',null);
  c.switchProfession('guardian');
  const before=quickArts(c.getLoadout());
  expect(c.pinNumber('guardian_reflect',3)).toBe(true);
  const after=quickArts(c.getLoadout());
  expect(after.free.id).toBe('guardian_reflect');
  expect(after.numbered).toHaveLength(3);
  expect(after.numbered.map(s=>s.id)).toContain(before.free.id);
  expect(after.signature.id).toBe(before.signature.id);
  expect(after.numbered.map(s=>s.id)).not.toContain('guardian_reflect');
});

it('主栏与后备页优先，读取配装可移除冲突，不覆盖其他职业的选择',()=>{
  const {c,ids}=veteran('guardian');
  expect(c.bindProfessionSkill(ids[0],1)).toBe(true);
  expect(c.bindExtraSkill(ids[1],8)).toBe(true);
  expect(c.saveBuild(0)).toBe(true);
  expect(c.pinNumber(ids[0],1)).toBe(false);
  expect(c.pinNumber(ids[1],3)).toBe(false);
  expect(c.bindProfessionSkill('guardian_reflect',1)).toBe(true);
  expect(c.bindExtraSkill(null,8)).toBe(true);
  expect(c.pinNumber(ids[0],1)).toBe(true);
  expect(c.pinNumber(ids[1],3)).toBe(true);
  expect(c.pinNumber(ids[2],2)).toBe(true);
  expect(c.loadBuild(0)).toBe(true);
  expect(c.getLoadout().numberPins).toEqual([null,null,ids[2],null]);
  c.switchProfession('priest');
  expect(c.pinNumber('priest_spin',0)).toBe(true);
  const g=reload(c);
  g.switchProfession('guardian');
  expect(g.bindExtraSkill(ids[2],1)).toBe(true);
  expect(g.getLoadout().numberPins).toBeUndefined();
  expect(g.pinNumber(ids[3],0)).toBe(true);
  expect(g.bindProfessionSkill(ids[3],0)).toBe(true);
  expect(g.getLoadout().numberPins).toBeUndefined();
  g.switchProfession('priest');
  expect(g.getLoadout().numberPins).toEqual(['priest_spin',null,null,null]);
});

it('无后备页的旧档能切换配装，移回主栏时不残留快捷位',()=>{
  const {c,ids}=veteran('mage');
  const original=c.currentBook().equipped[0];
  expect(c.equipSkill(ids[0],0)).toBe(true);
  expect(c.saveBuild(1)).toBe(true);
  expect(c.equipSkill(original,0)).toBe(true);
  expect(c.pinNumber(ids[0],3)).toBe(true);
  expect(c.loadBuild(1)).toBe(true);
  expect(c.getLoadout().numberPins).toBeUndefined();
  expect(c.pinNumber(ids[1],0)).toBe(true);
  expect(c.equipSkill(ids[1],2)).toBe(true);
  expect(reload(c).state.numberPins).toBeUndefined();
});

it('无效位置、未学技、被动、觉醒和跨职业伪造都不授招，脏档修复幂等',()=>{
  const {c,ids}=veteran('guardian');
  const unlearned=lessonsFor('guardian')[7].id,passive=PROFESSION_PASSIVES.guardian[0].id;
  expect(c.learnProfessionSkill(passive)).toBe(true);
  expect(c.bindExtraSkill(ids[0],0)).toBe(true);
  const snapshot=structuredClone(c.state);
  for(const index of [4,-1,1.1,NaN])expect(c.pinNumber(ids[1],index)).toBe(false);
  for(const id of ['guardian_awakening',passive,unlearned,'cinder_slash','__proto__',ids[0]])
    expect(c.pinNumber(id,0)).toBe(false);
  expect(c.state).toEqual(snapshot);
  const forged={...snapshot,numberPins:{
    guardian:[ids[0],ids[1],ids[1],unlearned,ids[2]],mage:[ids[1],passive,'guardian_awakening','__proto__'],
    priest:'priest_spin',imaginary:['priest_spin'],swordsman:[true,{},false,9],
  }};
  const g=new Campaign(restoreCampaign(forged,null)!,null);
  expect(g.state.numberPins).toEqual({guardian:[null,ids[1],null,null]});
  expect(g.getLoadout().skills[unlearned]).toBeUndefined();
  expect(reload(g).state.numberPins).toEqual(g.state.numberPins);
});

it('基础职业栏中的其他职业同源进阶记录，不能通过 Y 当成已学习的职业技能',()=>{
  const c=Campaign.create('swordsman','standard',null);
  c.switchProfession('guardian');
  const raw=structuredClone(c.state);
  raw.books.swordsman.skills.guardian_adv_1=1;
  raw.numberPins={guardian:[null,null,null,'guardian_adv_1']};
  const g=new Campaign(restoreCampaign(raw,null)!,null);
  expect(g.getLoadout().numberPins).toBeUndefined();
  expect(g.pinNumber('guardian_adv_1',3)).toBe(false);
  expect(quickArts(g.getLoadout()).free.id).not.toBe('guardian_adv_1');
});
