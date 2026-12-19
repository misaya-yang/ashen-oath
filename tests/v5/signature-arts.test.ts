import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Effects} from '../../src/game/combat/Effects';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';
import type {CombatEvent} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const end of cleanup.splice(0))end();});
function play(path:PathId,x=135,y=0,boss=false){
 const base=path==='mage'||path==='elementalist'?'mage':'swordsman';
 const c=Campaign.newGame(base,'standard',null);
 if(path!=='mage'&&path!=='swordsman')c.switchProfession(path);
 if(path==='guardian')expect(c.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
 const id=path+'_signature';
 const sim=new CombatSystem({player:c.getLoadout(),width:1750,spawn:{x:700,y:445},seed:43,difficulty:'standard',
  enemies:[{id:'foe',x:700+x,y:445+y,pack:0,authoredMoves:true,
   definition:{...content.enemies.ashbone,hp:30000,boss,poise:9000,speed:0,moves:[],block:0}}]});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 cleanup.push(()=>{input.dispose();sim.dispose();});
 const tap=(key='Digit4',axis='')=>{
  if(axis)input.setKey(axis,true);
  input.setKey(key,true);input.setKey(key,false);
  if(axis)input.setKey(axis,false);
 };
 const p=sim.player,e=sim.enemies[0];
 const tick=(count=1)=>{
  for(let i=0;i<count;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
 };
 const hit=(parryable=true)=>sim.hit(p,{attacker:e,amount:24,move:'cleave',dir:-1,poise:8,element:'physical',parryable});
 const hits=()=>events.filter(h=>h.type==='hit'&&h.moveId===id&&h.targetId==='foe');
 return {sim,events,tap,tick,p,e,hits,hit,id};
}

it('the sheathed blade turns into the incoming swing instead of striking empty air',()=>{
 const guard=play('swordsman',-103),miss=play('swordsman',-103),heavy=play('swordsman',90);
 for(const r of [guard,miss,heavy]){r.tap();r.tick(6);}
 expect(guard.p.x).toBeLessThan(700);
 const hp=guard.p.hp;
 guard.hit();heavy.hit(false);
 for(const r of [guard,miss,heavy])r.tick(38);
 expect(guard.p.hp).toBe(hp);
 expect(guard.p.x).toBeLessThan(guard.e.x);
 expect(guard.hits()).toHaveLength(1);
 expect(miss.hits()).toHaveLength(0);
 expect(heavy.p.hp).toBeLessThan(hp);
});

it('a second press retraces the real diagonal approach, without paying or refreshing cooldown',()=>{
 const r=play('assassin',112,38);
 r.tap('Digit4','KeyS');r.tick(27);
 expect(r.p.x).toBeGreaterThan(890);
 expect(r.p.y).toBeGreaterThan(496);
 const cd=r.p.cooldowns[r.id],energy=r.p.stamina;
 r.tap();r.tick(33);
 expect(r.p.x).toBeCloseTo(700);
 expect(r.p.y).toBeCloseTo(445);
 expect(r.hits().map(h=>h.dir)).toEqual([1,-1]);
 expect(r.p.cooldowns[r.id]).toBeLessThan(cd);
 expect(r.p.stamina).toBeGreaterThanOrEqual(energy);
 expect(r.sim.snapshot.chainWindow).toBeUndefined();
});

it('a missed launch never opens the air pursuit. On contact the paladin jumps to deliver the follow-up',()=>{
 const away=play('paladin',362),r=play('paladin',115);
 for(const sim of [away,r]){sim.tap();sim.tick(19);}
 expect(away.sim.snapshot.chainWindow).toBeUndefined();
 expect(r.e.z).toBeGreaterThan(12);
 r.tap();let high=0;
 for(let i=0;i<42;i++){r.tick();high=Math.max(high,r.p.z);}
 expect(high).toBeGreaterThan(110);
 expect(r.p.z).toBe(0);
 expect(r.hits()).toHaveLength(2);
});

it('falling into a star well leaves a real position to exchange with, and it eventually expires',()=>{
 const r=play('mage',274,-81),expired=play('mage',274,-81);
 for(const sim of [r,expired]){sim.tap('Digit4','KeyW');sim.tick(28);}
 const mana=r.p.mana;
 expect(r.p.x).toBeLessThan(700);
 r.tap();r.tick(30);
 expect(r.p.x).toBeGreaterThan(945);
 expect(r.p.y).toBeLessThan(379);
 expect(r.e.x).toBeLessThan(r.p.x-50);
 expect(r.hits()).toHaveLength(2);
 expect(r.p.mana).toBeGreaterThanOrEqual(mana);
 expired.tick(90);expired.tap();expired.tick(35);
 expect(expired.p.x).toBeLessThan(700);
 expect(expired.hits()).toHaveLength(1);
});

it('the hammer can fish an enemy from either side lane, but a heavy target cannot be towed',()=>{
 const near=play('priest',211,74),far=play('priest',211,-74),heavy=play('priest',211,74,true);
 for(const r of [near,far,heavy]){r.tap('Digit4','KeyS');r.tick(70);}
 expect(near.hits().length).toBeGreaterThan(far.hits().length);
 expect(near.e.y).toBeLessThan(488);
 expect(heavy.e.x).toBeCloseTo(911);
 expect(heavy.e.y).toBeCloseTo(519);
});

it('the same prism key reaches distant lanes with lightning, catches a wing in ice or pushes a rear flank away',()=>{
 const flow=play('elementalist',432),ice=play('elementalist',220,94),fire=play('elementalist',-96);
 flow.tap();ice.tap('Digit4','KeyW');fire.tap('Digit4','KeyS');
 for(const sim of [flow,ice,fire])sim.tick(28);
 expect([flow,ice,fire].map(r=>r.hits()[0]?.element)).toEqual(['lightning','frost','fire']);
 expect(ice.e.statuses.frozen).toBeGreaterThan(.1);
 expect(fire.e.x).toBeLessThan(579);
});

it('the guardian can angle into a real frontal block but does not catch a backstab',()=>{
 const r=play('guardian',139,53),back=play('guardian',-67);
 for(const sim of [r,back]){sim.tap('Digit4','KeyS');sim.tick(8);sim.hit();sim.tick(42);}
 expect(r.p.y).toBeGreaterThan(479);
 expect(r.p.hp).toBe(r.p.maxHp);
 expect(r.hits()).toHaveLength(1);
 expect(back.p.hp).toBeLessThan(back.p.maxHp);
});

it('the shield catches the live arrow but lets a second high shot fly past',()=>{
 const r=play('guardian',290),bolts=new Effects(r.sim);
 r.tap();r.tick(3);
 for(const z of [59,145])bolts.shoot({kind:'enemy-bolt',origin:{x:r.p.x+104,y:r.p.y,z},
  face:-1,speed:719,range:350,radius:9,
  hit:{attacker:r.e,move:'cinderbow-0',amount:24,poise:11,dir:-1,element:'fire'}});
 for(let i=0;i<10;i++){bolts.update(1/60);r.tick();}
 expect(bolts.projectiles.map(b=>b.z)).toEqual([145]);
 expect(r.p.hp).toBe(r.p.maxHp);
 expect(r.events.filter(e=>e.type==='parry'&&e.moveId===r.id)).toHaveLength(1);
});

it('a recall reverses one live shield and tows victims before its normal turn point',()=>{
 const r=play('guardian',254);
 r.tap('KeyU');r.tick(37);
 expect(r.p.statuses.shieldAway).toBe(1);
 const disc=r.sim.snapshot.projectiles.find(p=>p.kind==='shield')!;
 expect(disc.returning).toBe(false);
 const far=r.e.x;
 r.tap();r.tick(6);
 expect(r.sim.snapshot.projectiles.find(p=>p.id===disc.id)?.returning).toBe(true);
 let nearest=r.e.x;
 for(let i=0;i<35;i++){r.tick();nearest=Math.min(nearest,r.e.x);}
 expect(nearest).toBeLessThan(far-90);
 expect(r.p.statuses.shieldAway).toBe(0);
 expect(r.events.filter(e=>e.type==='projectile'&&e.kind==='shield'&&e.phase==='return')).toHaveLength(1);
 expect(r.hits()).toHaveLength(1);
});

it('double-tapping before the first contact buffers exactly one return cut',()=>{
 const r=play('assassin');
 r.tap();r.tick(4);r.tap();r.tick(50);
 expect(r.hits().map(h=>h.dir)).toEqual([1,-1]);
 expect(r.p.x).toBeCloseTo(700);
 r.tap();r.tick(45);
 expect(r.hits()).toHaveLength(2);
});

it.each(['paladin','mage'] as const)('an early second press also works on the %s pursuit',path=>{
 const r=play(path,path==='paladin'?129:269);
 r.tap();r.tick(4);r.tap();r.tick(67);
 expect(r.hits()).toHaveLength(2);
 expect(r.sim.snapshot.chainWindow).toBeUndefined();
 expect(r.p.cooldowns[r.id]).toBeGreaterThan(3);
});
