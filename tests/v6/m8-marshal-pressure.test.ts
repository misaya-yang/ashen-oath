import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {nightHunts} from '../../src/data/nightHunts';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type Difficulty} from '../../src/shared/types';

// Isolate ONE independent mistake: the exact same real second-stance collision,
// with/without a previous ash seal on the defender. Do not force the callback,
// buff max HP, bypass armor, or issue healing/defense commands. The measured
// damage observer forwards unchanged to the normal damage transaction.
function measure(index:number,difficulty:Difficulty,prior:boolean){
 const site=nightHunts.filter(s=>s.rank===7)[index],c=Campaign.newGame('swordsman',difficulty,null);c.state.level=site.level;
 const s=new CombatSystem({player:c.getLoadout(),width:1650,seed:7,difficulty,spawn:{x:450,y:445},
   enemies:[{id:'boss',x:830,y:445,chief:true,pack:0,definition:nightChief(site,{difficulty,entryLevel:site.level,events:{musterBalanceV6:true}})}]});
 const p=s.player,b=s.enemies[0],events=[];let capture=false,seeded=false;
 const hits:{raw:number;loss:number;move:string;at:number;remaining:number}[]=[];
 const hit=s.hit.bind(s);
 s.hit=(t,h)=>{const previous=t.hp;
   if(capture&&h.attacker===b&&t===p&&h.move.endsWith('-rite')&&!hits.length){
    const ok=hit(t,h);if(t.hp<previous)hits.push({raw:h.amount,loss:previous-t.hp,move:h.move,at:s.encounterTime,remaining:t.hp});return ok;
   }return hit(t,h);
 };
 try{
  expect(s.hit(b,{attacker:p,move:'phase-boundary',amount:b.maxHp*10,poise:0,dir:1,element:'physical'})).toBe(true);
  for(let i=0;i<530&&!hits.length;i++){
   if(prior&&!seeded&&s.snapshot.zones.some(z=>z.sourceMove===site.id+'-rite'&&!z.active&&z.delay<=.10)){p.statuses.ashSeal=5;seeded=true;} // one isolated prior hit, before the actual pulse
   s.update(1/60,EMPTY_INPUT);const batch=s.drainEvents();events.push(...batch);
   if(batch.some(e=>e.type==='phase'&&e.phase==='2'))capture=true;
  }
  return {contact:hits[0],max:p.maxHp,stamp:p.statuses.ashSeal??0,
   warnings:events.filter(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId===site.id+'-rite').map(e=>[e.time,e.kind,e.x,e.y])};
 }finally{s.dispose();}
}
it.each(nightHunts.filter(s=>s.rank===7).map(s=>[s.army,s.captain] as const))('%s/%s: standard first and repeated stand-in-the-same-rite mistakes pay equal base damage; challenge retains its charged repeat',army=>{
 for(const d of ['standard','challenge'] as const){
  const plain=measure(army,d,false),repeat=measure(army,d,true);
  expect(plain.warnings.length).toBeGreaterThan(0);expect(repeat.warnings).toEqual(plain.warnings);
  expect(plain.contact?.loss).toBeGreaterThan(0);expect(plain.stamp).toBe(6);expect(repeat.stamp).toBe(6);
  expect(repeat.contact.at).toBe(plain.contact.at);expect(repeat.contact.move).toBe(plain.contact.move);
  if(d==='standard')expect(repeat.contact).toEqual(plain.contact);
  else{
   expect(repeat.contact.raw).toBeCloseTo(Math.min(plain.contact.raw*2,plain.max*.65),7);
   expect(repeat.contact.loss).toBeGreaterThan(plain.contact.loss);
  }
 }
});
