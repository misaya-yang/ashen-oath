import {expect,it} from 'vitest';
import {nightHunts} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {nightChief} from '../../src/game/ai/nightChief';
import {armyFrame,armyRig,sealFrame} from '../../src/game/animation/nightRig';
import {EMPTY_INPUT} from '../../src/shared/types';
import visibility from '../../src/game/animation/visibility-data.json';

const masks:Record<string,string>=visibility.sheets;
it('逐夜开场的 48 位敌将均有独立实绘身体，蓄势到首击不漂浮、不越帧',()=>{
 const bodies=new Set<string>(),actors=new Set<string>();
 for(const site of nightHunts){
  const player=Campaign.newGame('mage','standard',null).getLoadout();
  const definition=nightChief(site,{difficulty:'standard',entryLevel:site.level,events:{}});
  const sim=new CombatSystem({player,difficulty:'standard',seed:27,width:1650,spawn:{x:176,y:445},
    enemies:[{id:'gate',x:925,y:448,pack:0,chief:true,definition}]});
  try{
   const boss=sim.enemies[0],key=armyRig(boss.definitionId,boss.visualId)!;
   const mask=Buffer.from(masks[key],'base64');
   const rest=armyFrame(boss,key,0);
   bodies.add(mask.subarray(0,72).toString('hex'));
   actors.add(key);
   let load=-1,strike=-1;
   for(let tick=0;tick<280;tick++){
    sim.update(1/60,EMPTY_INPUT);
    const frame=armyFrame(boss,key,0);
    const act=boss.action;
    if(act?.phase==='startup'&&act.startup-act.elapsed<.08)load=frame.frame;
    if(act?.phase!=='active')continue;
    strike=frame.frame;
    const bits=mask.subarray(72*strike,72*(strike+1));
    expect(bits.length).toBe(72);
    // Footing is measured from the generated opaque mask, not the cell border.
    let bottom=bits.length-1;while(bottom>=0&&!bits[bottom])bottom--;
    expect(Math.abs(frame.origin[1]-(Math.floor(bottom/3)+1)*frame.layout[1]/24)*frame.scale,site.captain).toBeLessThan(19);
    expect(frame.scale).toEqual(rest.scale);
    expect(frame.facing).toBe(-1);
    break;
   }
   expect(load,site.captain).toBeGreaterThan(0);
   expect(strike,site.captain).toBeGreaterThan(0);
   expect(strike,site.captain).not.toBe(load);
  }finally{sim.dispose();}
 }
 expect(actors.size).toBe(48);
 expect(bodies.size).toBe(48);
});

it('附身机关从守将实战中生成，与旧丧灯和彼此的图像分开',()=>{
 const cells=new Set<number>();
 for(const id of ['01','13','20','25','35','43','51','53']){
  const site=nightHunts.find(h=>h.id.endsWith(id))!;
  const player=Campaign.newGame('swordsman','standard',null).getLoadout();
  const sim=new CombatSystem({player,difficulty:'standard',seed:27,width:1650,spawn:{x:521,y:445},
    enemies:[{id:'gate',x:925,y:448,pack:0,chief:true,definition:nightChief(site,{difficulty:'standard',entryLevel:site.level,events:{}})}]});
  try{
   for(let tick=0;tick<270;tick++){
    sim.update(1/60,EMPTY_INPUT);
    const obj=sim.enemies.find(e=>e.statuses.anchor);
    if(!obj)continue;
    const cell=sealFrame(obj.name);
    expect(cell,site.captain).toBeDefined();
    cells.add(cell!.frame);
    break;
   }
  }finally{sim.dispose();}
 }
 expect(cells.size).toBe(8);
 expect(sealFrame('丧灯')).toBeUndefined();
});
