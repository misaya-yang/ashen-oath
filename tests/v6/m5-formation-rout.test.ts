import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {nightHunts} from '../../src/data/nightHunts';
import {runtime} from '../../src/game/Runtime';
import {restoreCampaign} from '../../src/save/migrate';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type ActorViewState,type Difficulty,type InputFrame} from '../../src/shared/types';

function room(id='frontier_night00',difficulty:Difficulty='standard'){
  const c=Campaign.newGame('swordsman',difficulty,null),site=nightHunts.find(h=>h.id===id);
  if(site&&site.chapter>1){
    for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
    c.state.clears[site.parent]=1;
    for(const prior of nightHunts)if(prior.army===site.army&&prior.rank<site.rank)c.state.clears[prior.id]=1;
    expect(c.travelTown(site.town)).toBe(true);
  }
  expect(c.enterDungeon(id,difficulty)).toBe(true);
  return c;
}
const cold=(c:Campaign)=>new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
function battle(c:Campaign){
  const r=c.currentRoom()!;
  return new CombatSystem({player:c.getLoadout(),difficulty:c.state.difficulty,width:r.width??1280,
    seed:7,waves:r.waves,...c.roomBattle()});
}
function until(sim:CombatSystem,end:number){
  for(let i=0;i<1500&&sim.snapshot.time+1e-8<end;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.snapshot.time).toBeGreaterThanOrEqual(end-1e-8);
}
function blow(sim:CombatSystem,a:ActorViewState,amount:number,options={piercesGuard:false}){
  // Secondary, physical and not a skill/crit/OTG: isolates actual front guard and HP rounding.
  sim.hit(a,{attacker:sim.player,move:'splinter',dir:1,element:'physical',secondary:true,amount,
    poise:0,knock:0,piercesGuard:options.piercesGuard});
}
function swing(t:number,sim:CombatSystem):InputFrame{
  const p=sim.player,a=sim.enemies.find(e=>!e.dead&&e.routRole==='core')??sim.enemies.find(e=>!e.dead);
  const dx=a?a.x-p.x:0,dy=a?a.y-p.y:0,near=!!a&&Math.abs(dx)<123&&Math.abs(dy)<35,press=near&&t%13===0;
  return {...EMPTY_INPUT,x:Math.abs(dx)>53?Math.sign(dx):0,y:Math.abs(dy)>9?Math.sign(dy):0,
    lightPressed:press,light:press,skill:near&&t%70===0?6:null};
}
afterEach(()=>{runtime.campaign=null;runtime.combat=null;});

it('a real level-one departure: prioritize the live officer, break once, flee without a kill, save/reload and open the next gate',()=>{
  let c=room(),sim=battle(c);
  const roster=c.roomBattle().enemies,initialKills=c.state.kills;
  expect(c.roomBattle().routCoreIds).toEqual(['post0/mob0']);
  expect(c.doorOpen('post1')).toBe(false);
  const paid=roster.find(a=>a.id==='post0/mob1')!;
  const fleeing=new Set<string>(),kills=new Set<string>();
  let broke=0,coldRead=false,secondWave=false,clock=-1;
  for(let t=0;t<1600&&!sim.snapshot.complete&&!sim.player.dead;t++){
    sim.update(1/60,swing(t,sim));
    const events=sim.drainEvents();
    for(const e of events){
      if(e.type==='kill'&&e.targetId)kills.add(e.targetId);
      if(e.type!=='action'||e.kind!=='formation-rout')continue;
      if(e.phase==='break'){
        broke++;clock=e.time;expect(e.targetId).toBe('post0/mob0');expect(e.duration).toBe(6);
        expect(sim.enemies.find(a=>a.uid===paid.id)).toMatchObject({dead:false});
        expect(sim.enemies.find(a=>a.uid===paid.id)!.statuses.routed).toBeFalsy();
        expect(sim.enemies.some(a=>!a.dead&&a.statuses.routed===6)).toBe(true);
      }
      if(e.phase==='flee'){
        expect(fleeing.has(e.targetId!)).toBe(false);fleeing.add(e.targetId!);
        expect(roster.find(s=>s.id===e.targetId)).toMatchObject({routRole:'reserve',definition:{xp:0,reward:0}});
      }
    }
    runtime.campaign=c;runtime.combat=sim;runtime.handleCombat(events,1/60,0);
    if(!coldRead&&broke&&sim.snapshot.time>clock+.75){
      const cp=sim.checkpoint(),earned=structuredClone(c.state.run!.earned),n=c.state.kills;
      expect(cp.rout!.remaining).toBeLessThan(5.26);expect(cp.rout!.remaining).toBeGreaterThan(5.20);
      c.saveCheckpoint(cp);c=cold(c);const again=battle(c);again.restore(c.checkpoint()!);
      expect(again.drainEvents().filter(e=>e.kind==='formation-rout')).toEqual([]);
      expect(again.checkpoint().rout!.remaining).toBeCloseTo(cp.rout!.remaining,8);
      expect(again.enemies.some(a=>a.statuses.routed>5.2&&!a.dead)).toBe(true);
      expect(again.enemies.some(a=>a.uid==='post0/mob0')).toBe(false);
      expect(c.state.run!.earned).toEqual(earned);expect(c.state.kills).toBe(n);
      sim.dispose();sim=again;coldRead=true;
    }
    if(!secondWave&&sim.enemies.some(a=>a.uid.includes('/reserve1-')&&!a.dead)){
      secondWave=true;
      const arriving=sim.enemies.find(a=>a.uid.includes('/reserve1-')&&!a.dead)!;
      expect(arriving.statuses.routed).toBeGreaterThan(0);
      expect(arriving.statuses.routed).toBeCloseTo(6+clock-sim.snapshot.time,7);
    }
  }
  expect({broke,coldRead,secondWave}).toEqual({broke:1,coldRead:true,secondWave:true});
  expect(sim.snapshot.complete).toBe(true);expect(sim.player.dead).toBe(false);
  expect(fleeing.size).toBeGreaterThan(0);
  expect([...fleeing].some(id=>kills.has(id))).toBe(false);
  expect(c.state.kills-initialKills).toBe(kills.size);
  expect(new Set(c.state.run!.slain.post0)).toEqual(new Set(roster.map(a=>a.id)));
  const comparator=room();
  for(const paidOrReserve of comparator.roomBattle().enemies)comparator.recordKill(paidOrReserve.id);
  expect(c.state.run!.earned).toEqual(comparator.state.run!.earned);
  expect(c.bountyStatus()).toEqual(comparator.bountyStatus());
  expect(c.roomClear()).toBe(true);expect(c.doorOpen('post1')).toBe(true);
  const saved=cold(c),n=saved.state.kills,earn=structuredClone(saved.state.run!.earned);
  for(const id of fleeing)expect(saved.recordKills([{uid:id,fled:true},{uid:id}])).toBe(0);
  expect(saved.state.kills).toBe(n);expect(saved.state.run!.earned).toEqual(earn);
  expect(saved.enterRoom('post1',sim.checkpoint())).toBe(true);expect(saved.checkpoint()?.rout).toBeUndefined();
  sim.dispose();
});

it('front-facing actual shield loses its normal 24% block; one real unshielded contact gains exactly 50%',()=>{
  const c=room('frontier_night20'),sim=battle(c),base=battle(c);
  const uid=c.roomBattle().enemies.find(s=>s.routRole==='reserve'&&s.definition.block===.24)!.id;
  const off=base.enemies.find(a=>a.uid===uid)!,on=sim.enemies.find(a=>a.uid===uid)!;
  expect(on.dir).toBe(-1);expect(sim.player.x).toBeLessThan(on.x);
  const core=sim.enemies.find(a=>a.routRole==='core')!;
  blow(sim,core,core.maxHp*10,{piercesGuard:true});
  const amount=20;blow(sim,on,amount);blow(base,off,amount);
  expect([off.maxHp-off.hp,on.maxHp-on.hp]).toEqual([15,30]);
  expect(base.drainEvents().find(e=>e.type==='hit'&&e.targetId===uid)?.data?.blocked).toBe(true);
  expect(sim.drainEvents().find(e=>e.type==='hit'&&e.targetId===uid)?.data?.blocked).not.toBe(true);
  sim.dispose();base.dispose();
});

it('35% exactly does not flee, one HP below does; an outright kill still resolves one actual kill',()=>{
  const c=room('frontier_night35'),sim=battle(c),[r,s]=sim.enemies.filter(a=>a.routRole==='reserve'),leader=sim.enemies.find(a=>a.routRole==='core')!;
  expect([r.maxHp,s.maxHp]).toEqual([140,140]);
  blow(sim,r,91,{piercesGuard:true});blow(sim,s,92,{piercesGuard:true});
  expect([r.hp,s.hp]).toEqual([49,48]);expect(r.hp/r.maxHp).toBe(.35);
  expect(sim.drainEvents().filter(e=>e.phase==='flee')).toHaveLength(0);
  blow(sim,leader,leader.maxHp*10,{piercesGuard:true});let ev=sim.drainEvents();
  expect(r.dead).toBe(false);expect(s.statuses.fled).toBe(1);expect(ev.filter(e=>e.phase==='flee').map(e=>e.targetId)).toEqual([s.uid]);
  blow(sim,r,999,{piercesGuard:true});ev=sim.drainEvents();
  expect(ev.filter(e=>e.type==='kill').map(e=>e.targetId)).toEqual([r.uid]);expect(ev.some(e=>e.phase==='flee')).toBe(false);
  sim.dispose();
});

it('one formation clock expires at 6.00 combat seconds; survivors cannot attack during it and a second officer will not refresh it',()=>{
  const c=room('frontier_night20'),sim=battle(c),uid=c.roomBattle().enemies.find(s=>s.routRole==='reserve'&&s.definition.block)!.id;
  const soldier=sim.enemies.find(e=>e.uid===uid)!,core=sim.enemies.find(e=>e.routRole==='core')!;
  blow(sim,core,core.maxHp*10,{piercesGuard:true});sim.drainEvents();
  const start=sim.snapshot.time;until(sim,start+5.95);let ev=sim.drainEvents();
  expect(soldier.statuses.routed).toBeCloseTo(.05,5);
  expect(ev.some(e=>e.actorId===uid&&(e.phase==='windup'||e.phase==='strike'))).toBe(false);
  expect(sim.checkpoint().rout?.remaining).toBeCloseTo(.05,5);
  until(sim,start+6.01);expect(soldier.statuses.routed).toBeFalsy();
  expect(sim.checkpoint().rout).toMatchObject({remaining:0});
  // A second real officer may still be alive in this native roster. It cannot refresh the clock.
  const other=sim.enemies.find(e=>!e.dead&&e.routRole==='core')!;
  blow(sim,other,other.maxHp*10,{piercesGuard:true});expect(sim.drainEvents().some(e=>e.phase==='break'&&e.kind==='formation-rout')).toBe(false);
  expect(soldier.statuses.routed).toBeFalsy();sim.dispose();
});

it('unmarked old departures and waves without a core are untouched; forged paid, future-wave and duplicate flee outcomes never pay',()=>{
  const c=room(),regular=c.roomBattle().enemies.filter(s=>s.pack===0),core=regular.find(s=>s.routRole==='core')!,r=regular.find(s=>s.routRole==='reserve')!;
  const before=JSON.parse(JSON.stringify(c.state));delete before.run.events.musterBalanceV6;
  const old=new Campaign(restoreCampaign(before,null)!,null);
  expect(old.roomBattle().enemies.every(e=>e.routRole===undefined)).toBe(true);
  expect(old.roomBattle().enemies.map(s=>s.id)).toEqual(c.roomBattle().enemies.map(s=>s.id));
  const ids=[r.id,regular.find(s=>s.id==='post0/mob1')!.id,c.roomBattle().enemies.find(s=>s.pack===1&&s.routRole==='reserve')!.id];
  expect(c.recordKills(ids.map(uid=>({uid,fled:true})))).toBe(0);
  c.recordKill(core.id);const earned=structuredClone(c.state.run!.earned),kills=c.state.kills;
  expect(c.recordKills(ids.slice(1).map(uid=>({uid,fled:true})))).toBe(0);
  expect(c.recordKills([{uid:r.id,fled:true},{uid:r.id,fled:true},{uid:r.id}])).toBe(1);
  expect(c.state.run!.earned).toEqual(earned);expect(c.state.kills).toBe(kills);
  const without=room('frontier_wick','standard');expect(without.roomBattle().routCoreIds).toBeUndefined();
  expect(without.roomBattle().enemies.some(e=>e.id.includes('/reserve'))).toBe(true);
});


it('an already committed real attack stops on the actual standard break; a paid flanker keeps deciding',()=>{
  const c=room(),sim=battle(c),leader=sim.enemies.find(a=>a.routRole==='core')!;
  let active:ActorViewState|undefined;
  for(let t=0;t<480&&!active;t++){
    sim.update(1/60,{...EMPTY_INPUT,x:t<63?1:0,y:t<12?-1:0});sim.drainEvents();
    active=sim.enemies.find(a=>a.routRole==='reserve'&&a.action?.phase==='startup');
  }
  expect(active?.action?.phase).toBe('startup');const who=active!.uid;
  const start=sim.snapshot.time;blow(sim,leader,leader.maxHp*10,{piercesGuard:true});
  expect(active!.action).toBeNull();expect(active!.statuses.routed).toBe(6);sim.drainEvents();
  until(sim,start+1.9);const after=sim.drainEvents();
  expect(after.some(e=>e.actorId===who&&(e.phase==='strike'||e.type==='hit'))).toBe(false);
  expect(sim.snapshot.zones.some(z=>z.owner===who)).toBe(false);
  expect(sim.enemies.find(a=>a.uid==='post0/mob1')!.aiState).not.toBe('溃势');
  sim.dispose();
});

it('a paid rank-and-file death cannot trigger rout; forged future-commander saves and unearned flee receipts are ignored',()=>{
  const c=room('frontier_wick','challenge'),sim=battle(c),reserve=sim.enemies.find(a=>a.routRole==='reserve')!;
  const future=c.roomBattle().enemies.find(s=>s.pack>0&&s.routRole==='core')!;
  const opening=c.roomBattle().enemies.find(s=>s.pack===0&&s.routRole==='core')!;
  const invalid={...sim.checkpoint(),rout:{source:future.id,remaining:6}};
  sim.restore(invalid);expect(sim.checkpoint().rout).toBeUndefined();expect(reserve.statuses.routed).toBeFalsy();
  const paid=sim.enemies.find(a=>!a.routRole)!;blow(sim,paid,paid.maxHp*10,{piercesGuard:true});
  expect(sim.drainEvents().filter(e=>e.kind==='formation-rout')).toHaveLength(0);
  const bearer=sim.enemies.find(a=>a.uid===opening.id)!;blow(sim,bearer,bearer.maxHp*10,{piercesGuard:true});
  expect(sim.checkpoint().rout?.remaining).toBe(6);
  runtime.campaign=c;runtime.combat=sim;runtime.handleCombat(sim.drainEvents(),0,0);
  const spoof={id:-1,time:sim.snapshot.time,type:'action' as const,kind:'formation-rout',phase:'flee',actorId:sim.player.uid,targetId:reserve.uid};
  runtime.handleCombat([spoof],0,0);expect(c.state.run!.slain.bend).not.toContain(reserve.uid);
  expect(reserve.dead).toBe(false);
  sim.dispose();
});
