import {describe,expect,it} from 'vitest';
import {isolatedChief} from '../v6/support/legacy-chief-witness';
import {herlKnot} from '../../src/game/vfx/herlKnot';

// Exercise the shipped ritual itself. V3 replaced the launch order of the old
// story tape; controlled legal damage is applied at the chosen pulse boundary.
function play(lead:number|null){
 const f=isolatedChief('rootwarden','rootwarden-rite',250),{sim,boss}=f;
 try{
 const healStart=boss.hp,frames:{t:number;fraction:number;delay:number}[]=[];
 f.until(()=>sim.enemies.some(x=>x.statuses.anchor>0));
 const knot=sim.enemies.find(x=>x.statuses.anchor>0)!;const hit=()=>sim.hit(knot,{attacker:sim.player,move:'ground_1',amount:999,poise:5,dir:1,element:'sword'});
 let hitTick=-1,healTick=-1,breakTick=-1,collapse=0,gone=-1,attempt=false;
 for(let n=0;n<390;n++){
   const z=sim.snapshot.zones.find(x=>x.kind==='ritual-circle'&&x.owner===boss.uid&&x.delay>0);
   const k=herlKnot(sim.snapshot);
   if(k){expect(k.stem).toHaveLength(9);expect(k.stem[0]).toEqual({x:boss.x+boss.dir*9,y:boss.y-boss.z-76});
     expect(k.bud).toEqual({x:knot.x,y:knot.y-knot.z-33});expect(k.stem.at(-1)).toEqual(k.bud);
     if(z&&z.delay<=.5){
       expect(k.terminal?.remaining).toBe(z.delay);expect(k.terminal?.fraction).toBeCloseTo(1-z.delay/.5,10);
       expect(z.delay).not.toBe(sim.snapshot.zones.find(x=>x.kind==='anchor-life')?.delay);
       frames.push({t:n,fraction:k.terminal!.fraction,delay:z.delay});
     }else expect(k.terminal).toBeUndefined();
   } else if(gone<0)gone=n;
   if(!attempt&&lead!==null&&((lead>=0&&z&&z.delay<=(lead+1)/60+1e-8)||(lead<0&&healTick>=0&&n>=healTick-lead))){
     attempt=true;if(hit())hitTick=n;
   }
   const es=f.step();if(es.some(e=>e.type==='heal'&&e.moveId==='rootwarden-rite'))healTick=n;
   if(es.some(e=>e.kind==='ritual-break')){breakTick=n;collapse=boss.statuses.bossCollapse;}
   if((healTick>=0&&n-healTick>5)||(breakTick>=0&&n-breakTick>5))break;
 }
 return {heal:boss.hp-healStart,cap:Math.round(boss.maxHp*.055),hitTick,healTick,breakTick,collapse,expired:!!knot.statuses.expired,dead:knot.dead,gone,frames,attempt};
 }finally{sim.dispose();}
}
describe('赫尔同根借寿：扣住真正的输血拍',()=>{
 it.each([644,648])('最后一刀及时起手 #%i：实际命中先于脉冲，打断回血并拿反击',old=>{
 const r=play(old===644?4:0),control=play(null);expect(r.attempt).toBe(true);expect(r.hitTick).toBeGreaterThan(0);
 expect(control.healTick-r.hitTick).toBe(old===644?4:0);expect(r.heal).toBe(0);expect(r.breakTick).toBe(r.hitTick+2);
 expect(r.collapse).toBe(4.5);expect(r.dead).toBe(true);expect(r.expired).toBe(false);expect(r.gone).toBe(r.hitTick+1);});
 it('金珠只走一次，下一拍真输血，不跟全局或清理时钟回绕',()=>{
 const r=play(null),a=r.frames;expect(a.length).toBeGreaterThan(25);expect(a[0].fraction).toBeLessThan(.06);
 expect(a.every((x,i)=>!i||x.fraction>a[i-1].fraction)).toBe(true);expect(a.at(-1)!.delay).toBeLessThanOrEqual(1/60+1e-8);
 expect(a.at(-1)!.t).toBe(r.healTick);expect(r.gone).toBe(r.healTick+1);});
 it.each([649,652,null])('晚一拍、已经回血才挥或根本不挥（%s）：不能再从枯根索取硬直',old=>{
 const r=play(old===null?null:old===649?-1:-4);expect(r.healTick).toBeGreaterThan(0);expect(r.heal).toBe(r.cap);expect(r.heal).toBeGreaterThan(0);
 expect(r.attempt).toBe(old!==null);expect(r.hitTick).toBe(-1);expect(r.expired).toBe(true);expect(r.dead).toBe(true);expect(r.breakTick).toBe(-1);});
});
