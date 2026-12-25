import {describe,it,expect} from 'vitest';
import {arena} from '../v6/m7-resonance-cases';
import type {CrossingSlug} from '../../src/data/crossings';

function fight(id:CrossingSlug,opts:Parameters<typeof arena>[2]={targets:[{x:490,boss:true}]}){
  const g=arena('hearth',0,opts);
  const wear=(forgeSoul?:CrossingSlug)=>g.s.applyLoadout({...g.book,forgeSoul});
  wear(id);
  const hits=()=>g.events.filter(e=>e.type==='hit'&&e.moveId==='forge-'+id);
  const procs=()=>g.events.filter(e=>e.type==='action'&&e.phase==='forge');
  const view=()=>g.s.snapshot.forgeSoul;
  return {...g,wear,hits,procs,view};
}

describe('炉魂 · 经过输入与真实命中的六条构筑路线',()=>{
  const paths=['swordsman','mage','elementalist','priest','guardian','paladin','assassin'] as const;
  it.each(paths)('%s 满蓄能引锚，投射与多段不会多次收网',job=>{
    const g=fight('keel',{job,targets:[{x:489,boss:true},{x:555,y:498}]});
    try{
      g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);g.step(84);
      expect(g.procs()).toHaveLength(1);
      expect(g.hits().filter(e=>e.targetId==='foe1')).toHaveLength(1);
    }finally{g.close();}
  });
  it.each(paths)('%s 的空中普攻命中，落地形成一次震波',job=>{
    const g=fight('sluice',{job,targets:[{x:482,boss:true},{x:459,y:511}]});
    try{
      g.tap('Space');g.step(4);g.tap('KeyJ');g.step(80);
      expect(g.s.player.z).toBe(0);
      expect(g.hits().filter(e=>e.targetId==='foe1')).toHaveLength(1);
    }finally{g.close();}
  });
  it.each(paths)('%s 的首栏主动技实际命中可牵出回刃，普通攻击无效',job=>{
    const g=fight('masque',{job,targets:[{x:486,boss:true}]});
    try{
      g.tap('KeyJ');g.step(42);expect(g.procs()).toHaveLength(0);
      g.tap('KeyU');g.step(105);
      expect(g.procs()).toHaveLength(1);
      expect(g.hits().map(e=>e.targetId)).toEqual(['foe0']);
    }finally{g.close();}
  });
  it('末段仅射一次，三针沿不同纵深飞行，能击中后排且不会续连击',()=>{
    const g=fight('comb',{job:'mage',targets:[{x:530,boss:true},{x:711,y:489},{x:705,y:401},{x:718}]});
    try{
      g.tap('KeyJ');g.step(20);g.tap('KeyJ');g.step(20);g.tap('KeyJ');g.until(()=>g.procs().length===1);
      const needles=g.s.snapshot.projectiles.filter(e=>e.sourceMove==='forge-comb');
      expect(needles).toHaveLength(3);
      expect(new Set(needles.map(e=>e.vy)).size).toBe(3);
      g.step(47);
      expect(new Set(g.hits().map(e=>e.targetId))).toEqual(new Set(['foe0','foe1','foe2','foe3']));
      expect(g.procs()).toHaveLength(1);
      expect(g.s.snapshot.combo).toBeLessThan(g.events.filter(e=>e.type==='hit').length);
    }finally{g.close();}
  });
  it('招架后的下一次直接命中才起钟，停顿后同目标吃第二次削势',()=>{
    const g=fight('pendulum');
    try{
      g.tap('KeyK');g.swingOnPlayer();
      expect(g.view()?.ready).toBeGreaterThan(2);
      g.step(19);g.tap('KeyJ');
      g.until(()=>!!g.view()?.cooldown);
      expect(g.hits()).toHaveLength(0);
      const before=g.s.enemies[0].poise,contact=g.s.snapshot.time;
      g.until(()=>g.hits().length>0);
      expect(g.hits()[0].time-contact).toBeCloseTo(.30,1);
      expect(g.s.enemies[0].poise).toBeLessThan(before-20);
      g.step(48);expect(g.hits()).toHaveLength(1);
    }finally{g.close();}
  });
  it('满蓄重击才收锚，侧线杂兵真实靠近，精英不被拖行，远处安全',()=>{
    const g=fight('keel',{targets:[{x:486,boss:true},{x:630,y:508},{x:604,y:362,elite:true},{x:765,y:544}]});
    try{
      g.tap('MouseHeavy');g.step(42);
      expect(g.events.some(e=>e.type==='hit')).toBe(true);expect(g.hits()).toHaveLength(0);
      g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);
      g.until(()=>g.hits().length>0);g.step(12);
      expect(g.hits().map(e=>e.targetId)).toEqual(['foe0','foe1','foe2']);
      expect(g.s.enemies[1].x).toBeLessThan(620);expect(g.s.enemies[1].y).toBeLessThan(508);
      expect(g.s.enemies[2].x).toBeCloseTo(604);
    }finally{g.close();}
  });
  it('空闪不给穿阵，精准闪避后地面轻击才穿透并沿出手方向滑步',()=>{
    const g=fight('whiteout',{targets:[{x:752},{x:780}]});
    try{
      g.tap('ShiftLeft');expect(g.view()?.ready).toBe(0);g.swingOnPlayer();
      expect(g.view()?.ready).toBeGreaterThan(2);
      g.step(28);g.tap('KeyJ');g.until(()=>g.procs().length>0);
      const from=g.s.player.x;
      expect(g.hits().map(e=>e.targetId)).toEqual(['foe0','foe1']);
      g.step(15);
      expect(g.s.player.x-from).toBeGreaterThan(67);
      expect(g.s.player.x-from).toBeLessThan(115);
    }finally{g.close();}
  });
  it('空中 J 命中后切实落地才震飞侧线，地面 J 和远离落点者不受益',()=>{
    const g=fight('sluice',{targets:[{x:482,boss:true},{x:459,y:511},{x:634,y:532}]});
    try{
      g.tap('KeyJ');g.step(30);expect(g.procs()).toHaveLength(0);
      g.tap('Space');g.step(4);g.tap('KeyJ');
      g.until(()=>!!g.view()?.ready);expect(g.s.player.z).toBeGreaterThan(1);
      expect(g.hits()).toHaveLength(0);
      g.until(()=>g.hits().length>0);
      expect(g.s.player.z).toBe(0);
      expect(g.s.enemies[0].z).toBe(0);expect(g.s.enemies[1].vz).toBeGreaterThan(200);
      expect(g.hits().map(e=>e.targetId)).toEqual(['foe0','foe1']);
    }finally{g.close();}
  });
  it('普通攻击不偷触发帷刃，主动技命中后从目标背面斩返',()=>{
    const g=fight('masque');
    try{
      g.tap('KeyJ');g.step(24);expect(g.procs()).toHaveLength(0);
      g.tap('KeyU');g.until(()=>!!g.view()?.cooldown);
      const contact=g.s.snapshot.time;
      g.until(()=>g.hits().length>0);
      const target=g.s.enemies[0],hit=g.hits()[0];
      expect(hit.time-contact).toBeCloseTo(.24,1);
      expect((hit.x!-target.x)*target.dir).toBeLessThan(0);
      g.step(60);expect(g.hits()).toHaveLength(1);
    }finally{g.close();}
  });
  it('切装取消在途追击，共享冷却不因卸下、重装或读档刷新',()=>{
    const g=fight('masque');
    try{
      g.tap('KeyU');g.until(()=>!!g.view()?.cooldown);
      const remaining=g.view()!.cooldown;
      g.wear();expect(g.view()).toBeUndefined();
      g.wear('whiteout');expect(g.view()?.cooldown).toBe(remaining);
      g.s.restore(structuredClone(g.s.checkpoint()));
      g.wear('masque');expect(g.view()?.cooldown).toBe(remaining);
      g.step(48);expect(g.hits()).toHaveLength(0);
      expect(g.view()?.cooldown).toBeLessThan(remaining);
    }finally{g.close();}
  });
  it('同一炉魂刷新面板不截断追击，实际卸装备取消飞针且不会退还冷却',()=>{
    const shadow=fight('masque');
    try{
      shadow.tap('KeyU');shadow.until(()=>!!shadow.view()?.cooldown);
      shadow.wear('masque');shadow.step(42);expect(shadow.hits()).toHaveLength(1);
    }finally{shadow.close();}
    const g=fight('comb',{job:'mage',targets:[{x:530,boss:true},{x:780}]});
    try{
      g.tap('KeyJ');g.step(20);g.tap('KeyJ');g.step(20);g.tap('KeyJ');g.until(()=>g.procs().length===1);
      expect(g.s.snapshot.projectiles.some(e=>e.sourceMove==='forge-comb')).toBe(true);
      g.wear();g.wear('comb');
      expect(g.s.snapshot.projectiles.some(e=>e.sourceMove==='forge-comb')).toBe(false);
      g.step(47);
      expect(g.hits().some(e=>e.targetId==='foe1')).toBe(false);
      expect(g.view()?.cooldown).toBeGreaterThan(2);
    }finally{g.close();}
  });
  it('精准防御窗口自然到期，卸下换回也不能继承蓄势',()=>{
    const g=fight('pendulum');
    try{
      g.tap('KeyK');g.swingOnPlayer();g.step(202);
      expect(g.view()?.ready).toBe(0);
      g.tap('KeyJ');g.step(47);expect(g.hits()).toHaveLength(0);
      g.tap('KeyK');g.swingOnPlayer();expect(g.view()?.ready).toBeGreaterThan(0);
      g.wear();g.wear('pendulum');expect(g.view()?.ready).toBe(0);
    }finally{g.close();}
  });
  it('三加二套装与沉锚分别结算，同一重击只触发一次合契',()=>{
    const g=fight('keel');
    try{
      g.s.applyLoadout({...g.book,forgeSoul:'keel',setCounts:{hearth:3,vigil:2}});
      g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);g.step(62);
      expect(g.events.filter(e=>e.phase==='resonance')).toHaveLength(1);
      expect(g.procs()).toHaveLength(1);
      expect(g.s.snapshot.statusBadges?.some(b=>b.kind==='set')).toBe(true);
      expect(g.s.player.statuses.ward).toBeGreaterThan(0);
      expect(g.view()?.cooldown).toBeGreaterThan(2);
    }finally{g.close();}
  });
});
