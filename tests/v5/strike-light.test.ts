import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {strikeLight,type Radiance} from '../../src/game/vfx/strikeLight';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

const party=['guardian','swordsman','mage','assassin','priest','paladin','elementalist'] as const;

function traces(job:typeof party[number],slot:number){
 const extra=job==='mage'||job==='swordsman'?undefined:job;
 const base=job==='mage'||job==='elementalist'?'mage':'swordsman';
 const hero=slot===4?Campaign.newPrologueGame(base,'standard',null,extra):Campaign.newGame(base,'standard',null);
 if(extra&&slot!==4)expect(hero.switchProfession(extra)).toBe(true);
 const sim=new CombatSystem({player:hero.getLoadout(),difficulty:'standard',width:1850,spawn:{x:591,y:452},seed:17,
   enemies:[{id:'foe',pack:0,x:706,y:464,definition:{...content.enemies.ashbone,hp:7000,poise:1000,moves:[],block:0,speed:0}}]});
 const seen:Array<{event:CombatEvent;lights:Parameters<Radiance>[]}>=[];
 try{
  for(let frame=0;frame<128;frame++){
   sim.update(1/60,{...EMPTY_INPUT,skill:frame===0?slot:null});
   for(const event of sim.drainEvents()){
    const lights:Parameters<Radiance>[]=[];
    strikeLight(event,(...l)=>lights.push(l));
    seen.push({event,lights});
   }
  }
 }finally{sim.dispose();}
 return seen;
}

it.each(party)('%s keeps each volley at the travelled position and throws the final light out to both sides',job=>{
 const cues=traces(job,4);
 const beats=cues.filter(c=>c.event.phase==='volley'&&c.event.kind==='awakening');
 expect(beats.length).toBeGreaterThan(2);
 for(const {event,lights} of beats){
  expect(lights.some(([x,y])=>x===event.x&&Math.abs(y-event.y!)<=12)).toBe(true);
 }
 const finish=cues.find(c=>c.event.phase==='finisher'&&c.event.kind==='awakening')!;
 const land=finish.event.x!;
 const ends=finish.lights.map(([x,,,,,,,,dx])=>x+dx);
 expect(Math.min(...ends)).toBeLessThan(land-90);
 expect(Math.max(...ends)).toBeGreaterThan(land+90);
 expect(finish.lights.every(l=>l.every(Number.isFinite)&&l[6]<.6)).toBe(true);
 expect(cues.some(c=>c.event.phase==='dissolve'&&c.lights.length)).toBe(false);
});

it('the returning shield lights the collision, never the thrower or a zero-damage hit',()=>{
 const hit=traces('guardian',6).find(c=>c.event.type==='hit'&&c.event.amount!>0)!;
 expect(hit.event.moveId).toBe('guardian_boomerang');
 expect(hit.lights.some(([x])=>x===hit.event.x)).toBe(true);
 const events:unknown[]=[];
 for(const e of [{...hit.event,amount:0},{...hit.event,actorId:'foe'}]){
  strikeLight(e,(...args)=>events.push(args));
 }
 expect(events).toHaveLength(0);
});
